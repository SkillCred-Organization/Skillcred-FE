import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { MapPin, Plus, Search, Upload, UserRound, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import AuthPageLayout from '../../components/pages/AuthPageLayout'
import { AuthAlert, AuthField, AuthSubmit } from '../../components/pages/AuthControls'
import { saveOnboarding } from '../../lib/api'
import { saveListedSkills } from '../../lib/listedSkills'
import { uploadAvatar } from '../../lib/avatar'
import { setAvatar, useAvatarUrl } from '../../lib/avatarStore'
import { useAuth } from '../auth/authContext'
import { onboardingKey } from './useOnboardingGate'

type AboutYou = { headline: string; location: string }
const popularSkills = ['Docker', 'Express', 'TypeScript', 'Testing', 'Node.js', 'PostgreSQL', 'REST APIs', 'Git', 'Python', 'Figma', 'SQL']

export default function OnboardingPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const avatar = useAvatarUrl(user?.id)
  const fileInput = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState(1)
  const [skills, setSkills] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [skillError, setSkillError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const { register, trigger, getValues, formState: { errors } } = useForm<AboutYou>({
    mode: 'onTouched', defaultValues: { headline: '', location: '' },
  })
  const initials = (user?.fullName || '').trim().split(/\s+/).slice(0, 2).map(name => name[0]).join('').toUpperCase()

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
  function addSkill(value: string) {
    const name = value.trim().replace(/\s+/g, ' ')
    if (!name) return
    if (name.length > 40) { setSkillError('Use 40 characters or fewer for each skill.'); return }
    if (skills.some(skill => skill.toLowerCase() === name.toLowerCase())) { setQuery(''); return }
    if (skills.length >= 20) { setSkillError('You can add up to 20 skills. Remove one before adding another.'); return }
    setSkills(current => [...current, name]); setQuery(''); setSkillError('')
  }
  async function finish() {
    if (saving || uploading) return
    setSaving(true); setError('')
    try {
      await saveOnboarding({ ...getValues(), skills: [] })
      await saveListedSkills(skills)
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
    <p className="auth-description">{step === 1 ? 'This appears at the top of your profile. You can change it later.' : 'Add your skills now. Tests are optional and available for supported skills.'}</p>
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
        <AuthField label="Search skills" placeholder="e.g. Python, Figma, SQL" helperText="Press Enter to add. Up to 20." icon={<Search />} value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addSkill(query) } }} error={skillError} />
        {query.trim() && <button type="button" className="auth-link setup-add" onClick={() => addSkill(query)}>Add “{query.trim()}”</button>}
        {skills.length > 0 && <ul className="setup-skills" aria-label="Your skills">{skills.map(skill => <li key={skill}><button type="button" aria-label={`Remove ${skill}`} onClick={() => { setSkills(current => current.filter(value => value !== skill)); setSkillError('') }}>{skill}<X size={16} aria-hidden="true" /></button></li>)}</ul>}
        <p className="setup-popular-label">Popular skills</p>
        <ul className="setup-skills setup-popular">{popularSkills.filter(skill => !skills.some(value => value.toLowerCase() === skill.toLowerCase())).slice(0, 4).map(skill => <li key={skill}><button type="button" disabled={skills.length >= 20} onClick={() => addSkill(skill)}>{skill}<Plus size={16} aria-hidden="true" /></button></li>)}</ul>
      </>}
      <AuthSubmit busy={saving || uploading} busyText={uploading ? 'Uploading photo…' : 'Saving profile…'}>{step === 1 ? 'Continue' : 'Go to my dashboard'}</AuthSubmit>
      <div className="setup-links">
        {step === 2 && <button type="button" className="auth-link" disabled={saving} onClick={() => { setError(''); setStep(1) }}>Back</button>}
        <button type="button" className="auth-link" disabled={saving || uploading} onClick={() => { if (step === 1) { setError(''); setStep(2) } else void finish() }}>Skip for now</button>
      </div>
    </form>
  </section></AuthPageLayout>
}
