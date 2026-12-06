import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, Plus, TriangleAlert, X } from 'lucide-react'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import InlineAlert from '../../components/ui/InlineAlert'
import Input from '../../components/ui/Input'
import Skeleton from '../../components/ui/Skeleton'
import Textarea from '../../components/ui/Textarea'
import Toggle from '../../components/ui/Toggle'
import { useToast } from '../../components/ui/toastContext'
import { getProjects } from '../../lib/api'
import { ApiError } from '../../lib/apiClient'
import { getPortfolio, savePortfolio } from '../../lib/portfolio'
import type { PortfolioSettings, PortfolioState } from '../../lib/portfolio'
import type { Project } from '../../types'

const MAX_LINKS = 8
const MAX_FEATURED = 12

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export default function PortfolioSettingsPage() {
  const toast = useToast()
  const [state, setState] = useState<PortfolioState | null>(null)
  const [form, setForm] = useState<PortfolioSettings | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})

  useEffect(() => {
    let cancelled = false
    Promise.all([getPortfolio(), getProjects().catch(() => [] as Project[])])
      .then(([p, list]) => {
        if (cancelled) return
        setState(p)
        setForm(p.settings)
        setProjects(list)
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  function set<K extends keyof PortfolioSettings>(key: K, value: PortfolioSettings[K]) {
    setForm((f) => (f ? { ...f, [key]: value } : f))
  }

  async function save() {
    if (!state || !form) return
    const changes: Partial<PortfolioSettings> = {}
    const original = state.settings
    ;(Object.keys(form) as (keyof PortfolioSettings)[]).forEach((key) => {
      let value = form[key]
      if ((key === 'tagline' || key === 'about' || key === 'cvUrl') && typeof value === 'string' && value.trim() === '') {
        value = null as never // an empty box clears the field
      }
      if (!sameJson(value, original[key])) (changes as Record<string, unknown>)[key] = value
    })
    if (Object.keys(changes).length === 0) {
      toast.success('Nothing to save.')
      return
    }
    setSaving(true)
    setSaveError('')
    setFieldErrors({})
    try {
      const next = await savePortfolio(changes)
      setState(next)
      setForm(next.settings)
      toast.success('Portfolio saved.')
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'PREMIUM_REQUIRED') setSaveError('The portfolio is a Premium feature. Upgrade to save changes.')
        else if (err.code === 'HANDLE_REQUIRED') setSaveError('Choose a profile link first, then turn your portfolio on.')
        else if (err.code === 'INVALID_FEATURED') {
          setSaveError('One of the featured projects is not available. Reloading your projects.')
          setAttempt((a) => a + 1)
        } else {
          setFieldErrors(err.fieldErrors ?? {})
          setSaveError(err.message)
        }
      } else {
        setSaveError("Couldn't save your portfolio. Please try again.")
      }
    } finally {
      setSaving(false)
    }
  }

  function toggleFeatured(id: string) {
    if (!form) return
    const has = form.featuredProjectIds.includes(id)
    if (!has && form.featuredProjectIds.length >= MAX_FEATURED) {
      setSaveError(`You can feature up to ${MAX_FEATURED} projects.`)
      return
    }
    setSaveError('')
    set('featuredProjectIds', has ? form.featuredProjectIds.filter((x) => x !== id) : [...form.featuredProjectIds, id])
  }

  function move(id: string, dir: -1 | 1) {
    if (!form) return
    const ids = [...form.featuredProjectIds]
    const i = ids.indexOf(id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    set('featuredProjectIds', ids)
  }

  const err = (key: string) => fieldErrors[key]?.[0]

  if (error) {
    return (
      <div className="mx-auto max-w-3xl">
        <EmptyState
          icon={TriangleAlert}
          title="Something went wrong"
          message="It's on our side. Please try again in a moment."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setError(false)
                setAttempt((a) => a + 1)
              }}
            >
              Retry
            </Button>
          }
        />
      </div>
    )
  }

  if (!state || !form) {
    return (
      <div role="status" aria-label="Loading portfolio" className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  const locked = state.locked
  const titleOf = (id: string) => projects.find((p) => p.id === id)?.title ?? 'Project'

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <h1 className="text-2xl font-semibold text-ink">Portfolio</h1>
        <p className="text-sm text-ink-muted">Your Premium page for employers, with your tested skills and best work.</p>
      </header>

      {locked && (
        <div className="space-y-3">
          <InlineAlert variant="info" title={state.premium ? 'Renew Premium to bring your portfolio back' : 'Your portfolio is a Premium feature'}>
            {state.premium
              ? 'Your settings are kept. When you renew, your page comes back exactly as it was.'
              : 'You can look around, but you need Premium to save and publish.'}
          </InlineAlert>
          <Link
            to="/app/billing"
            className="inline-flex h-10 items-center justify-center rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-dark"
          >
            {state.premium ? 'Renew Premium' : 'Upgrade to Premium'}
          </Link>
        </div>
      )}

      {state.needsHandle && (
        <InlineAlert
          variant="warning"
          title="Choose a profile link first"
          actionLabel="Choose link"
          onAction={() => (window.location.href = '/app/share')}
        >
          Your portfolio uses the same link as your free profile.
        </InlineAlert>
      )}

      {state.live && state.publicPath && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-verified-text/20 bg-verified-bg/50 p-4">
          <div>
            <p className="text-sm font-medium text-ink">Your portfolio is live</p>
            <p className="break-all text-sm text-ink-muted">{state.publicPath}</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void navigator.clipboard
                .writeText(`${window.location.origin}${state.publicPath}`)
                .then(() => toast.success('Link copied.'))
                .catch(() => toast.error("Couldn't copy the link."))
            }}
          >
            Copy link
          </Button>
        </section>
      )}

      <fieldset disabled={locked || saving} className="space-y-4">
        <section className="rounded-xl border border-line bg-white p-5">
          <Toggle
            checked={form.enabled}
            onChange={(v) => set('enabled', v)}
            label="Show my portfolio page"
            description="When on, anyone with your portfolio link can see it."
          />
        </section>

        <section className="space-y-4 rounded-xl border border-line bg-white p-5">
          <Input
            label="Tagline"
            placeholder="e.g. Backend developer who ships"
            maxLength={120}
            value={form.tagline ?? ''}
            onChange={(e) => set('tagline', e.target.value)}
            error={err('tagline')}
          />
          <Textarea
            label="About"
            placeholder="A few lines about you and your work"
            maxLength={3000}
            value={form.about ?? ''}
            onChange={(e) => set('about', e.target.value)}
            error={err('about')}
          />
          <Input
            label="CV link"
            placeholder="https://drive.google.com/..."
            helperText="A link to your CV on Google Drive, Dropbox or your own site. We don't take file uploads."
            value={form.cvUrl ?? ''}
            onChange={(e) => set('cvUrl', e.target.value)}
            error={err('cvUrl')}
          />
        </section>

        <section className="space-y-3 rounded-xl border border-line bg-white p-5">
          <h2 className="text-base font-semibold text-ink">Links</h2>
          {form.links.map((l, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
              <Input
                label="Label"
                placeholder="GitHub"
                value={l.label}
                onChange={(e) => set('links', form.links.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)))}
              />
              <Input
                label="Web address"
                placeholder="https://github.com/you"
                value={l.url}
                onChange={(e) => set('links', form.links.map((x, k) => (k === i ? { ...x, url: e.target.value } : x)))}
              />
              <button
                type="button"
                aria-label="Remove link"
                onClick={() => set('links', form.links.filter((_, k) => k !== i))}
                className="flex size-10 items-center justify-center rounded-md text-ink-muted hover:bg-cream"
              >
                <X className="size-4" />
              </button>
            </div>
          ))}
          {err('links') && <p className="text-sm text-error">{err('links')}</p>}
          {form.links.length < MAX_LINKS && (
            <Button type="button" variant="outline" size="sm" icon={<Plus className="size-3.5" />} onClick={() => set('links', [...form.links, { label: '', url: '' }])}>
              Add link
            </Button>
          )}
        </section>

        <section className="space-y-3 rounded-xl border border-line bg-white p-5">
          <div>
            <h2 className="text-base font-semibold text-ink">Featured projects</h2>
            <p className="text-sm text-ink-muted">Pick up to {MAX_FEATURED}. They appear first, in the order below.</p>
          </div>

          {form.featuredProjectIds.length > 0 && (
            <ol className="divide-y divide-line rounded-lg border border-line">
              {form.featuredProjectIds.map((id, i) => (
                <li key={id} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <span className="w-5 text-ink-muted">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-ink">{titleOf(id)}</span>
                  <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(id, -1)} className="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-cream disabled:opacity-40">
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" aria-label="Move down" disabled={i === form.featuredProjectIds.length - 1} onClick={() => move(id, 1)} className="flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-cream disabled:opacity-40">
                    <ArrowDown className="size-4" />
                  </button>
                </li>
              ))}
            </ol>
          )}

          {projects.length === 0 ? (
            <p className="text-sm text-ink-muted">Add a project first, then you can feature it here.</p>
          ) : (
            <ul className="space-y-1">
              {projects.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-cream">
                    <input type="checkbox" checked={form.featuredProjectIds.includes(p.id)} onChange={() => toggleFeatured(p.id)} />
                    <span className="text-ink">{p.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-4 rounded-xl border border-line bg-white p-5">
          <Toggle checked={form.showSkills} onChange={(v) => set('showSkills', v)} label="Show my tested skills" description="Skills you passed, with scores." />
          <Toggle checked={form.showEmail} onChange={(v) => set('showEmail', v)} label="Show my email" description="Employers can see your email on the page." />
          <Toggle checked={form.openToWork} onChange={(v) => set('openToWork', v)} label="Open to work" description="Shows an Open to work tag." />
        </section>
      </fieldset>

      {saveError && <InlineAlert variant="error" title={saveError} />}

      <div className="flex justify-end">
        <Button loading={saving} disabled={locked} onClick={save}>
          Save portfolio
        </Button>
      </div>
    </div>
  )
}