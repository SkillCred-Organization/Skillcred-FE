import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Star, TriangleAlert } from 'lucide-react'
import Button from '../../components/ui/Button'
import ChoiceChip from '../../components/ui/ChoiceChip'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import { addSkill, getCatalogue, getMySkills, scoreText, statusLabel, statusStyle } from '../../lib/skills'
import type { Skill } from '../../lib/skills'
import { errorText } from '../../lib/errors'

type Filter = 'all' | 'passed' | 'untested' | 'failed'

const matches = (s: Skill, f: Filter) => {
  const status = s.mine?.status ?? 'added'
  if (f === 'all') return true
  if (f === 'passed') return status === 'passed'
  if (f === 'failed') return status === 'failed'
  return status === 'added' || status === 'in-progress'
}

function AddSkillModal({ owned, onClose, onAdded }: { owned: Set<string>; onClose: () => void; onAdded: () => void }) {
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
          if (!cancelled) setResults(r)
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

  const available = (results ?? []).filter((s) => !owned.has(s.id))

  return (
    <Modal title="Add a skill" onClose={onClose}>
      <div className="space-y-4">
        <Input
          label="Search skills"
          placeholder="e.g. TypeScript, Python, SQL"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoComplete="off"
        />
        {failed ? (
          <p className="text-sm text-ink-muted">Couldn&apos;t load skills. Please try again.</p>
        ) : results === null ? (
          <Skeleton className="h-24 w-full" />
        ) : available.length === 0 ? (
          <p className="text-sm text-ink-muted">No skills found.</p>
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
  const [skills, setSkills] = useState<Skill[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [filter, setFilter] = useState<Filter>('all')
  const [adding, setAdding] = useState(false)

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
  const count = (f: Filter) => (skills ? skills.filter((s) => matches(s, f)).length : undefined)
  const visible = (skills ?? []).filter((s) => matches(s, filter))
  const verified = skills ? skills.filter((s) => s.mine?.status === 'passed').length : 0

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Skills</h1>
          <p className="text-sm text-ink-muted">A skill shows as Verified after you pass its practical test.</p>
          {skills && skills.length > 0 && (
            <p className="mt-1 text-xs text-ink-muted">
              {verified} of {skills.length} skills verified
            </p>
          )}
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
          icon={Star}
          title="No skills yet"
          message="Add a skill, then take its practical test to get it verified."
          action={<Button onClick={() => setAdding(true)}>Add skill</Button>}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {(
              [
                ['all', 'All'],
                ['passed', 'Verified'],
                ['untested', 'Not tested'],
                ['failed', 'Not passed'],
              ] as [Filter, string][]
            ).map(([value, label]) => (
              <ChoiceChip key={value} label={label} count={count(value)} selected={filter === value} onClick={() => setFilter(value)} />
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-muted">No skills here.</p>
          ) : (
            <ul className="space-y-3">
              {visible.map((s) => {
                const status = s.mine?.status ?? 'added'
                return (
                  <li key={s.id}>
                    <Link
                      to={`/app/skills/${s.id}`}
                      className="flex items-center gap-3 rounded-xl border border-line bg-white p-4 hover:bg-cream"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-cream text-ink-muted">
                        <Star className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink">{s.name}</p>
                        <p className="text-xs text-ink-muted">
                          {[s.category, scoreText(s.mine)].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle[status]}`}>
                        {statusLabel[status]}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}

      {adding && (
        <AddSkillModal owned={new Set((skills ?? []).map((s) => s.id))} onClose={() => setAdding(false)} onAdded={reload} />
      )}
    </div>
  )
}