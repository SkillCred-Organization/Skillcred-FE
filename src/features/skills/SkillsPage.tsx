import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Code, Plus, TriangleAlert } from 'lucide-react'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Skeleton from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import { errorText } from '../../lib/errors'
import { addSkill, isTestUnavailable, startTest, statusStyle, testErrorText } from '../../lib/skills'
import { getListedSkills, listSkill, removeListedSkill } from '../../lib/listedSkills'
import type { ListedSkill } from '../../lib/listedSkills'
import { publicUrl } from '../public/portfolio'

type Filter = 'all' | 'verified' | 'unverified'
function AddSkillModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  async function add(event: React.FormEvent) {
    event.preventDefault()
    if (pending.current) return
    const value = name.trim().replace(/\s+/g, ' ')
    if (!value || value.length > 40) { setError('Enter a skill name between 1 and 40 characters.'); return }
    pending.current = true; setBusy(true); setError('')
    try { await listSkill(value); onAdded(); onClose() }
    catch (cause) { setError(errorText(cause, 'Could not add this skill. Please try again.')) }
    finally { pending.current = false; setBusy(false) }
  }
  return <Modal title="Add a skill" onClose={() => { if (!pending.current) onClose() }} footer={<Button form="add-listed-skill" type="submit" loading={busy}>Add skill</Button>}>
    <form id="add-listed-skill" onSubmit={add} noValidate className="space-y-4">
      <p className="text-sm text-ink-muted">Type any skill you use. Tests are optional and only available for supported skills.</p>
      <Input label="Skill name" placeholder="e.g. TypeScript, Python, SQL" value={name} disabled={busy} onChange={event => setName(event.target.value)} error={error} autoComplete="off" />
      {error && <p role="alert">{error}</p>}
    </form>
  </Modal>
}

export default function SkillsPage() {
  const toast = useToast()
  const [skills, setSkills] = useState<ListedSkill[] | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [filter, setFilter] = useState<Filter>('all')
  const [adding, setAdding] = useState(false)
  const [busyName, setBusyName] = useState('')
  const pending = useRef(false)
  useEffect(() => {
    let cancelled = false
    getListedSkills().then(data => { if (!cancelled) { setSkills(data.items); setError(false) } }).catch(() => { if (!cancelled) setError(true) })
    return () => { cancelled = true }
  }, [attempt])
  const reload = () => setAttempt(value => value + 1)
  async function take(skill: ListedSkill) {
    if (!skill.testSkillId || pending.current) return
    pending.current = true; setBusyName(skill.name)
    try { await addSkill(skill.testSkillId); await startTest(skill.testSkillId) }
    catch (cause) { toast.error(isTestUnavailable(cause) ? 'Tests are not switched on.' : testErrorText(cause)) }
    finally { pending.current = false; setBusyName('') }
  }
  async function remove(skill: ListedSkill) {
    if (pending.current) return
    pending.current = true; setBusyName(skill.name)
    try { const data = await removeListedSkill(skill.name); setSkills(data.items); toast.success(`${skill.name} removed.`) }
    catch (cause) { toast.error(errorText(cause, 'Could not remove this skill. Please try again.')) }
    finally { pending.current = false; setBusyName('') }
  }
  const visible = (skills || []).filter(skill => filter === 'all' || (filter === 'verified' ? skill.verified : !skill.verified))
  return <div className="mx-auto max-w-5xl">
    <header className="mb-4 flex items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold text-ink">Skills</h1><p className="text-sm text-ink-muted">List what you know. A skill is Verified only after a verified test pass.</p></div><Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>Add skill</Button></header>
    {error ? <EmptyState icon={TriangleAlert} title="Could not load your skills" message="Please try again." action={<Button variant="outline" onClick={reload}>Retry</Button>} />
      : skills === null ? <div role="status" aria-label="Loading skills"><Skeleton className="h-40 w-full" /></div>
        : !skills.length ? <EmptyState icon={Code} title="No skills yet" message="Add any skill by typing its name. No test is required to list it." action={<Button onClick={() => setAdding(true)}>Add skill</Button>} />
          : <>
            <div className="mb-4 flex flex-wrap gap-2">{(['all', 'verified', 'unverified'] as const).map(value => <button key={value} onClick={() => setFilter(value)} aria-pressed={value === filter} className={`rounded-full px-3 py-1 text-sm ${value === filter ? 'bg-ink text-white' : 'bg-sand text-ink-muted'}`}>{value === 'all' ? 'All' : value === 'verified' ? 'Verified' : 'Not verified'}</button>)}</div>
            <ul className="space-y-3">{visible.map(skill => {
              const status = skill.status || 'added'
              const credential = skill.verified && publicUrl(skill.credentialUrl || '')
              return <li key={skill.name.toLowerCase()} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-4">
                <Code className="size-5 shrink-0 text-brand" /><div className="min-w-0 flex-1 basis-48"><div className="flex flex-wrap items-center gap-2"><p className="font-medium text-ink">{skill.name}</p><span className={`rounded-full px-2 py-0.5 text-xs ${skill.verified ? statusStyle.passed : statusStyle[status]}`}>{skill.verified ? 'Verified' : status === 'passed' ? 'Passed' : status === 'failed' ? 'Not passed' : status === 'in-progress' ? 'In progress' : 'Not tested'}</span></div><p className="text-xs text-ink-muted">{skill.testSkillId ? 'An optional test is available on Vera.' : 'Listed on your profile. No test is available yet.'}</p></div>
                {credential && <a className="public-link" href={credential} target="_blank" rel="noopener noreferrer">View credential</a>}
                {skill.testSkillId && <>{status === 'passed' || status === 'failed' ? <Link className="text-sm text-brand underline" to={`/app/skills/${encodeURIComponent(skill.testSkillId)}`}>{status === 'passed' ? 'View result' : 'View feedback'}</Link> : null}<Button size="sm" disabled={!!busyName} loading={busyName === skill.name} onClick={() => take(skill)}>{status === 'in-progress' ? 'Continue test' : status === 'failed' ? 'Retake test' : 'Take test'}</Button></>}
                <button className="text-sm text-ink-muted underline" disabled={!!busyName} onClick={() => remove(skill)} aria-label={`Remove ${skill.name}`}>Remove</button>
              </li>
            })}</ul>
            <p className="mt-4 text-sm text-ink-muted">Tests are free on every plan. You can list up to 20 skills.</p>
          </>}
    {adding && <AddSkillModal onClose={() => setAdding(false)} onAdded={reload} />}
  </div>
}
