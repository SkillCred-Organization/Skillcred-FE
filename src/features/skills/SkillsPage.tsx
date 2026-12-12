import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Code, Info, Plus, TriangleAlert, X } from 'lucide-react'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import {
  addSkill,
  getListedSkills,
  isTestUnavailable,
  listErrorText,
  listSkill,
  startTest,
  statusStyle,
  testErrorText,
  unlistSkill,
} from '../../lib/skills'
import type { ListedSkill } from '../../lib/skills'

type Kind = 'verified' | 'in-progress' | 'failed' | 'untested'
type Filter = 'all' | Kind

const ORDER: Kind[] = ['verified', 'in-progress', 'failed', 'untested']
const labels: Record<Kind, string> = { verified: 'Verified', 'in-progress': 'In progress', failed: 'Not passed', untested: 'Not tested' }
const styles: Record<Kind, string> = {
  verified: statusStyle.passed,
  'in-progress': statusStyle['in-progress'],
  failed: statusStyle.failed,
  untested: statusStyle.added,
}

const kindOf = (s: ListedSkill): Kind =>
  s.verified ? 'verified' : s.status === 'in-progress' ? 'in-progress' : s.status === 'failed' ? 'failed' : 'untested'

// A skill with no test yet is just listed: no "Not tested" badge
const showBadge = (s: ListedSkill) => kindOf(s) !== 'untested' || Boolean(s.testSkillId)

// The "Not tested" group only counts skills that actually have a test
const inGroup = (s: ListedSkill, k: Kind) => kindOf(s) === k && (k !== 'untested' || Boolean(s.testSkillId))

function caption(s: ListedSkill) {
  const kind = kindOf(s)
  if (kind === 'verified') return 'Passed the test on Vera'
  if (kind === 'failed') return 'You can retake the test'
  if (kind === 'in-progress') return 'Test started · continue when you are ready'
  return s.testSkillId ? 'Prove it with a practical test' : 'On your profile · no test for this skill yet'
}

const outline =
  'inline-flex h-9 shrink-0 items-center rounded-full border border-brand px-4 text-sm font-medium text-brand hover:bg-cream'

function AddSkillModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const value = name.trim().replace(/\s+/g, ' ')
    if (!value) {
      setError('Type a skill first.')
      return
    }
    if (value.length > 40) {
      setError('Keep the skill name under 40 characters.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await listSkill(value)
      toast.success(`${value} added.`)
      onAdded()
      onClose()
    } catch (err) {
      setError(listErrorText(err))
      setSaving(false)
    }
  }

  return (
    <Modal title="Add a skill" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Input
          label="Skill"
          placeholder="e.g. TypeScript, Git, Figma"
          helperText="Type any skill you have. Some skills also have a test you can take."
          value={name}
          maxLength={40}
          onChange={(e) => {
            setName(e.target.value)
            setError('')
          }}
          error={error}
          autoComplete="off"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Add skill
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function SkillsPage() {
  const toast = useToast()
  const [skills, setSkills] = useState<ListedSkill[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [filter, setFilter] = useState<Filter>('all')
  const [adding, setAdding] = useState(false)
  const [startingName, setStartingName] = useState('')
  const [removingName, setRemovingName] = useState('')

  useEffect(() => {
    let cancelled = false
    getListedSkills()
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
    const count = (k: Kind) => (skills ?? []).filter((s) => inGroup(s, k)).length
  const visible = (skills ?? []).filter((s) => filter === 'all' || inGroup(s, filter))

  async function take(s: ListedSkill) {
    if (!s.testSkillId) return
    setStartingName(s.name)
    try {
      await addSkill(s.testSkillId) // puts it on the test list (fine to repeat)
      await startTest(s.testSkillId) // gets a one-time link and leaves for Vera
    } catch (err) {
      setStartingName('')
      toast.error(isTestUnavailable(err) ? 'Tests are not switched on right now.' : testErrorText(err))
    }
  }

  async function remove(s: ListedSkill) {
    if (s.verified && !window.confirm(`Remove ${s.name}? It is Verified, and you would lose that badge.`)) return
    setRemovingName(s.name)
    try {
      await unlistSkill(s.name)
      toast.success(`${s.name} removed.`)
      reload()
    } catch (err) {
      toast.error(listErrorText(err))
    } finally {
      setRemovingName('')
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Skills</h1>
          <p className="text-sm text-ink-muted">A skill shows as Verified after you pass its test on Vera.</p>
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
          message="List the skills you have. Some of them have a test you can take to get Verified."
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
            {ORDER.filter((k) => count(k) > 0).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${styles[k]} ${filter === k ? 'ring-2 ring-ink/30' : ''}`}
              >
                {count(k)} {labels[k].toLowerCase()}
              </button>
            ))}
          </div>

          <ul className="space-y-3">
            {visible.map((s) => {
              const kind = kindOf(s)
              return (
                <li key={s.name} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-plum-bg text-plum-text">
                    <Code className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-ink">{s.name}</p>
                                            {showBadge(s) && (
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[kind]}`}>{labels[kind]}</span>
                      )}
                    </div>
                    <p className="text-xs text-ink-muted">{caption(s)}</p>
                  </div>

                  {s.testSkillId && kind !== 'verified' && (
                    <Button size="sm" loading={startingName === s.name} onClick={() => take(s)}>
                      {kind === 'failed' ? 'Retake test' : kind === 'in-progress' ? 'Continue test' : 'Take test'}
                    </Button>
                  )}
                  {s.testSkillId && (kind === 'verified' || kind === 'failed') && (
                    <Link to={`/app/skills/${s.testSkillId}`} className={outline}>
                      {kind === 'verified' ? 'View result' : 'View feedback'}
                    </Link>
                  )}
                  {kind === 'verified' && !s.testSkillId && s.credentialUrl && (
                    <a href={s.credentialUrl} target="_blank" rel="noopener noreferrer" className={outline}>
                      View credential
                    </a>
                  )}

                  <button
                    type="button"
                    aria-label={`Remove ${s.name}`}
                    disabled={removingName === s.name}
                    onClick={() => remove(s)}
                    className="flex size-8 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-cream"
                  >
                    <X className="size-4" />
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-confirmed-bg p-3 text-sm text-confirmed-text">
            <Info className="mt-0.5 size-4 shrink-0" />
            <p>Anyone can list a skill. Only skills with a test can become Verified, and only by passing it on Vera.</p>
          </div>
        </>
      )}

      {adding && <AddSkillModal onClose={() => setAdding(false)} onAdded={reload} />}
    </div>
  )
}