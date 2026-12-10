import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Code, Info, Plus, TriangleAlert } from 'lucide-react'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import { errorText } from '../../lib/errors'
import { formatDate } from '../../lib/format'
import {
  addSkill,
  getCatalogue,
  getMySkills,
  isTestUnavailable,
  startTest,
  statusLabel,
  statusStyle,
  testErrorText,
} from '../../lib/skills'
import type { Skill, SkillStatus } from '../../lib/skills'

type Filter = 'all' | SkillStatus
const ORDER: SkillStatus[] = ['passed', 'in-progress', 'failed', 'added']

function caption(s: Skill) {
  const m = s.mine
  const status = m?.status ?? 'added'
  if (status === 'passed') {
    const score = m && m.bestScore !== null ? `score ${m.bestScore} / 1000` : ''
    return ['Passed', m?.passedAt ? formatDate(m.passedAt) : '', score].filter(Boolean).join(' · ')
  }
  if (status === 'failed') return 'Feedback ready · you can retake the test'
  if (status === 'in-progress') return 'Test started · continue when you are ready'
  return 'Prove it with a practical test'
}

const outline =
  'inline-flex h-9 shrink-0 items-center rounded-full border border-brand px-4 text-sm font-medium text-brand hover:bg-cream'

function AddSkillModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Skill[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [adding, setAdding] = useState('')

   useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      getCatalogue(q)
        .then((r) => {
          if (cancelled) return
          setResults(r)
          setFailed(false)
        })
        .catch(() => {
          if (!cancelled) setFailed(true)
        })
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [q])

  async function add(skill: Skill) {
    setAdding(skill.id)
    try {
      await addSkill(skill.id)
      toast.success(`${skill.name} added.`)
      onAdded()
      onClose()
    } catch (err) {
      toast.error(errorText(err, "Couldn't add that skill. Please try again."))
      setAdding('')
    }
  }

  const available = (results ?? []).filter((s) => !s.mine)

  return (
    <Modal title="Add a skill" onClose={onClose}>
      <div className="space-y-4">
        <Input label="Search skills" placeholder="e.g. TypeScript, Python, SQL" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
        {failed ? (
          <p className="text-sm text-ink-muted">Couldn&apos;t load skills. Please try again.</p>
        ) : results === null ? (
          <Skeleton className="h-24 w-full" />
        ) : available.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {q.trim() ? `No skills match "${q.trim()}". Try a different search.` : 'No more skills to add right now.'}
          </p>
        ) : (
          <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {available.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{s.name}</p>
                  {s.category && <p className="text-xs text-ink-muted">{s.category}</p>}
                </div>
                <Button size="sm" variant="outline" loading={adding === s.id} onClick={() => add(s)}>
                  Add
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  )
}

export default function SkillsPage() {
  const toast = useToast()
  const [skills, setSkills] = useState<Skill[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [filter, setFilter] = useState<Filter>('all')
  const [adding, setAdding] = useState(false)
  const [startingId, setStartingId] = useState('')

  useEffect(() => {
    let cancelled = false
    getMySkills()
      .then((list) => {
        if (!cancelled) setSkills(list)
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const reload = () => setAttempt((a) => a + 1)
  const statusOf = (s: Skill): SkillStatus => s.mine?.status ?? 'added'
  const count = (st: SkillStatus) => (skills ?? []).filter((s) => statusOf(s) === st).length
  const visible = (skills ?? []).filter((s) => filter === 'all' || statusOf(s) === filter)

  async function take(skill: Skill) {
    setStartingId(skill.id)
    try {
      await startTest(skill.id) // gets a fresh one-time link and leaves for Vera
    } catch (err) {
      setStartingId('')
      toast.error(isTestUnavailable(err) ? 'Tests are not available right now.' : testErrorText(err))
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Skills</h1>
          <p className="text-sm text-ink-muted">A skill shows as Verified after you pass its practical test.</p>
        </div>
        <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
          Add skill
        </Button>
      </header>

      {error ? (
        <EmptyState
          icon={TriangleAlert}
          title="Something went wrong"
          message="It's on our side. Please try again in a moment."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setError(false)
                setSkills(null)
                reload()
              }}
            >
              Retry
            </Button>
          }
        />
      ) : skills === null ? (
        <div role="status" aria-label="Loading skills" className="space-y-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-16 w-full" />
          ))}
        </div>
      ) : skills.length === 0 ? (
        <EmptyState
          icon={Code}
          title="No skills yet"
          message="Add a skill, then take its practical test to get it verified."
          action={<Button onClick={() => setAdding(true)}>Add skill</Button>}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-full px-3 py-1 text-xs font-medium ${filter === 'all' ? 'bg-ink text-white' : 'bg-sand text-ink-muted'}`}
            >
              All {skills.length}
            </button>
            {ORDER.filter((st) => count(st) > 0).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle[st]} ${filter === st ? 'ring-2 ring-ink/30' : ''}`}
              >
                {count(st)} {statusLabel[st].toLowerCase()}
              </button>
            ))}
          </div>

          <ul className="space-y-3">
            {visible.map((s) => {
              const st = statusOf(s)
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-plum-bg text-plum-text">
                    <Code className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-ink">{s.name}</p>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyle[st]}`}>{statusLabel[st]}</span>
                    </div>
                    <p className="text-xs text-ink-muted">{caption(s)}</p>
                  </div>
                  {st === 'added' || st === 'in-progress' ? (
                    <Button size="sm" loading={startingId === s.id} onClick={() => take(s)}>
                      {st === 'in-progress' ? 'Continue test' : 'Take test'}
                    </Button>
                  ) : (
                    <Link to={`/app/skills/${s.id}`} className={outline}>
                      {st === 'passed' ? 'View result' : 'View feedback'}
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-confirmed-bg p-3 text-sm text-confirmed-text">
            <Info className="mt-0.5 size-4 shrink-0" />
            <p>Tests are free on every plan. Each test is taken on Vera and marked automatically.</p>
          </div>
        </>
      )}

      {adding && <AddSkillModal onClose={() => setAdding(false)} onAdded={reload} />}
    </div>
  )
}