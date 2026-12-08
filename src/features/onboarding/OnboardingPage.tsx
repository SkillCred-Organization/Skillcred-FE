import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { MapPin, Plus, Search, Upload, UserRound, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import AuthPageLayout from '../../components/pages/AuthPageLayout'
import { AuthAlert, AuthField, AuthSubmit } from '../../components/pages/AuthControls'
import { useToast } from '../../components/ui/toastContext'
import { saveOnboarding } from '../../lib/api'
import { uploadAvatar } from '../../lib/avatar'
import { setAvatar, useAvatarUrl } from '../../lib/avatarStore'
import { addSkills, getCatalogue } from '../../lib/skills'
import type { Skill } from '../../lib/skills'
import { useAuth } from '../auth/authContext'
import { onboardingKey } from './useOnboardingGate'

type AboutYou = { headline: string; location: string }
const MAX_SKILLS = 20

export default function OnboardingPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const avatar = useAvatarUrl(user?.id)
  const fileInput = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState(1)
  const [skills, setSkills] = useState<Skill[]>([])
  const [results, setResults] = useState<Skill[] | null>(null)
  const [catalogueFailed, setCatalogueFailed] = useState(false)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [skillError, setSkillError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const { register, trigger, getValues, formState: { errors } } = useForm<AboutYou>({
    mode: 'onTouched', defaultValues: { headline: '', location: '' },
  })
  const initials = (user?.fullName || '').trim().split(/\s+/).slice(0, 2).map(name => name[0]).join('').toUpperCase()

  // Search the catalogue while the learner types on step 2
    useEffect(() => {
    if (step !== 2) return
    let cancelled = false
    const timer = setTimeout(() => {
      getCatalogue(query)
        .then(list => {
          if (cancelled) return
          setResults(list)
          setCatalogueFailed(false)
        })
        .catch(() => { if (!cancelled) setCatalogueFailed(true) })
    }, 300)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [query, step])

  const options = (results ?? []).filter(skill => !skill.mine && !skills.some(picked => picked.id === skill.id)).slice(0, 8)

  async function upload(file?: File) {
    if (!file || !user || uploading) return
    setError('')
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setError('Choose a JPG or PNG photo.'); return }
    if (file.size > 3 * 1024 * 1024) { setError('Choose a photo smaller than 3 MB.'); return }
    setUploading(true)
    try { const result = await uploadAvatar(file); setAvatar(user.id, result.avatarUrl) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Your photo could not be uploaded. Please try again.') }
    finally { setUploading(false) }
  }
  function pick(skill: Skill) {
    if (skills.some(picked => picked.id === skill.id)) return
    if (skills.length >= MAX_SKILLS) { setSkillError(`You can add up to ${MAX_SKILLS} skills. Remove one before adding another.`); return }
    setSkills(current => [...current, skill]); setQuery(''); setSkillError('')
  }
  async function finish() {
    if (saving || uploading) return
    setSaving(true); setError('')
    try {
      // The free profile still gets the skill names, as before
      await saveOnboarding({ ...getValues(), skills: skills.map(skill => skill.name) })
      // The new skills list (catalogue ids) is what the tests use
      if (skills.length > 0) {
        const failed = await addSkills(skills.map(skill => skill.id))
        if (failed > 0) toast.error('Some skills could not be added. You can add them from the Skills page.')
      }
      if (user) localStorage.setItem(onboardingKey(user.id), '1')
      navigate('/app/dashboard', { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your profile could not be saved. Please try again.')
      setSaving(false)
    }
  }
  return <AuthPageLayout><section className="auth-panel setup-panel">
    <p className="setup-step">Step {step} of 2</p>
    <h1>{step === 1 ? 'Tell us about you' : 'Add your skills'}</h1>
    <p className="auth-description">{step === 1 ? 'This appears at the top of your profile. You can change it later.' : 'Add your skills now. Take a free practical test for any of them whenever you’re ready.'}</p>
    <AuthAlert message={error} focusOnShow />
    <form className="setup-form" noValidate onSubmit={event => {
      event.preventDefault()
      if (step === 1) void trigger('headline', { shouldFocus: true }).then(valid => { if (valid) { setError(''); setStep(2) } })
      else void finish()
    }}>
      {step === 1 ? <>
        <div className="setup-photo">
          {avatar ? <img src={avatar} alt="Your profile photo" width={56} height={56} /> : <span className="setup-avatar" aria-hidden="true">{initials}</span>}
          <input ref={fileInput} type="file" accept="image/jpeg,image/png" hidden onChange={event => { void upload(event.target.files?.[0]); event.target.value = '' }} />
          <button className="setup-upload" type="button" disabled={uploading} onClick={() => fileInput.current?.click()}><Upload size={16} aria-hidden="true" />{uploading ? 'Uploading…' : 'Upload photo'}</button>
          <span>JPG or PNG</span>
        </div>
        <div className="auth-fields">
          <AuthField label="Full name" value={user?.fullName || ''} readOnly autoComplete="name" icon={<UserRound />} />
          <AuthField label="Headline" placeholder="e.g. Backend Engineer" helperText="Your current or target role" maxLength={100} {...register('headline', { validate: value => !!value.trim() || 'Add your current or target role.' })} error={errors.headline?.message} />
          <AuthField label="Location (optional)" placeholder="e.g. Lagos, Nigeria" maxLength={100} autoComplete="address-level2" icon={<MapPin />} {...register('location')} />
        </div>
      </> : <>
        <AuthField label="Search skills" placeholder="e.g. Python, Figma, SQL" helperText={`Pick from the list. Up to ${MAX_SKILLS}.`} icon={<Search />} value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (options[0]) pick(options[0]) } }} error={skillError} />
        {skills.length > 0 && <ul className="setup-skills" aria-label="Your skills">{skills.map(skill => <li key={skill.id}><button type="button" aria-label={`Remove ${skill.name}`} onClick={() => { setSkills(current => current.filter(value => value.id !== skill.id)); setSkillError('') }}>{skill.name}<X size={16} aria-hidden="true" /></button></li>)}</ul>}
        <p className="setup-popular-label">{query.trim() ? 'Results' : 'Popular skills'}</p>
        {catalogueFailed
          ? <p className="setup-popular-label">Couldn’t load skills. You can add them later from the Skills page.</p>
          : results === null
            ? <p className="setup-popular-label">Loading…</p>
            : options.length === 0
              ? <p className="setup-popular-label">{query.trim() ? 'No skills match that search.' : 'No skills to show.'}</p>
              : <ul className="setup-skills setup-popular">{options.map(skill => <li key={skill.id}><button type="button" disabled={skills.length >= MAX_SKILLS} onClick={() => pick(skill)}>{skill.name}<Plus size={16} aria-hidden="true" /></button></li>)}</ul>}
      </>}
      <AuthSubmit busy={saving || uploading} busyText={uploading ? 'Uploading photo…' : 'Saving profile…'}>{step === 1 ? 'Continue' : 'Go to my dashboard'}</AuthSubmit>
      <div className="setup-links">
        {step === 2 && <button type="button" className="auth-link" disabled={saving} onClick={() => { setError(''); setStep(1) }}>Back</button>}
        <button type="button" className="auth-link" disabled={saving || uploading} onClick={() => { if (step === 1) { setError(''); setStep(2) } else void finish() }}>Skip for now</button>
      </div>
    </form>
  </section></AuthPageLayout>
}