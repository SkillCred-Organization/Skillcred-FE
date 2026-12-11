import { useRef, useState } from 'react'
import Modal from '../../components/ui/Modal'
import { ApiError } from '../../lib/apiClient'
import { sendPortfolioMessage } from '../../lib/portfolioContact'
import TurnstileChallenge from './TurnstileChallenge'

const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim()
type Fields = 'name' | 'email' | 'message'
export default function ContactModal({ handle, name, onClose, onUnavailable }: {
  handle: string; name: string; onClose: () => void; onUnavailable: () => void
}) {
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [token, setToken] = useState('')
  const [revision, setRevision] = useState(0)
  const [securityError, setSecurityError] = useState('')
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Partial<Record<Fields, string>>>({})
  const sending = useRef(false)
  const request = useRef({ key: crypto.randomUUID(), body: '' })
  const close = () => { if (!sending.current) onClose() }
  const retryCheck = () => { setToken(''); setSecurityError(''); setRevision(value => value + 1) }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current || !siteKey || blocked) return
    const data = new FormData(event.currentTarget)
    const body = { name: String(data.get('name') || '').trim(), email: String(data.get('email') || '').trim(), message: String(data.get('message') || '').trim(), website: String(data.get('website') || '') }
    const invalid: Partial<Record<Fields, string>> = {}
    if (body.name.length < 2 || body.name.length > 100) invalid.name = 'Enter a name between 2 and 100 characters.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) invalid.email = 'Enter a valid email address.'
    if (body.message.length < 10 || body.message.length > 3000) invalid.message = 'Write a message between 10 and 3000 characters.'
    setFields(invalid); setError('')
    if (Object.keys(invalid).length) return
    if (!token) { setError('Please complete the security check and try again.'); return }
    const signature = JSON.stringify(body)
    if (request.current.body && request.current.body !== signature) request.current.key = crypto.randomUUID()
    request.current.body = signature
    sending.current = true; setBusy(true)
    try {
      await sendPortfolioMessage(handle, { ...body, captchaToken: token }, request.current.key)
      setSent(true)
    } catch (cause) {
      if (cause instanceof ApiError && (cause.status === 404 || cause.code === 'PROFILE_UNAVAILABLE')) { onUnavailable(); return }
      if (cause instanceof ApiError) {
        const messages: Record<string, string> = {
          CAPTCHA_FAILED: 'Please complete the check and try again.',
          CONTACT_DISABLED: "This person isn't taking messages right now.",
          RATE_LIMITED: 'Too many attempts. Please try again in an hour.',
          INBOX_FULL: 'This person has received a lot of messages today. Please try tomorrow.',
        }
        setError(messages[cause.code || ''] || cause.message)
        if (cause.code === 'CONTACT_DISABLED') setBlocked(true)
        setFields(Object.fromEntries(Object.entries(cause.fieldErrors || {}).filter(([key]) => ['name', 'email', 'message'].includes(key)).map(([key, value]) => [key, value.join(' ')])))
      } else setError(cause instanceof Error ? cause.message : 'Your message could not be sent. Please try again.')
      retryCheck()
    } finally { sending.current = false; setBusy(false) }
  }
  return <Modal compact title={sent ? 'Message sent' : `Message ${name}`} onClose={close} footer={sent
    ? <button className="public-button" onClick={close}>Done</button>
    : <><button className="public-link" disabled={busy} onClick={close}>Cancel</button><button className="public-button" form="portfolio-contact" type="submit" disabled={busy || blocked || !siteKey || !token}>{busy ? 'Sending…' : 'Send message'}</button></>}>
    {sent ? <p role="status">Your message has been sent to {name}. They can reply using the email you provided.</p>
      : !siteKey ? <p role="status">Messaging is temporarily unavailable. Please try again later.</p>
        : <form id="portfolio-contact" className="contact-form" noValidate onSubmit={submit} aria-busy={busy}>
          <p>Your message goes to {name}’s inbox. Your email is shared with them so they can reply.</p>
          {error && <p role="alert">{error}</p>}
          <div className="grid gap-2"><label htmlFor="contact-name">Your name</label><input id="contact-name" name="name" autoComplete="name" minLength={2} maxLength={100} required disabled={busy} aria-invalid={!!fields.name} aria-describedby={fields.name ? 'contact-name-error' : undefined} />{fields.name && <span id="contact-name-error" role="alert">{fields.name}</span>}</div>
          <div className="grid gap-2"><label htmlFor="contact-email">Your email</label><input id="contact-email" name="email" type="email" autoComplete="email" required disabled={busy} aria-invalid={!!fields.email} aria-describedby={fields.email ? 'contact-email-error' : undefined} />{fields.email && <span id="contact-email-error" role="alert">{fields.email}</span>}</div>
          <div className="grid gap-2"><label htmlFor="contact-message">Message</label><textarea id="contact-message" name="message" minLength={10} maxLength={3000} required disabled={busy} aria-invalid={!!fields.message} aria-describedby={fields.message ? 'contact-message-error' : undefined} />{fields.message && <span id="contact-message-error" role="alert">{fields.message}</span>}</div>
          <div hidden aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <TurnstileChallenge siteKey={siteKey} revision={revision} onToken={value => { setToken(value); if (value) setSecurityError('') }} onError={setSecurityError} />
          {securityError && <div role="alert"><p>{securityError}</p><button type="button" className="public-link" disabled={busy} onClick={retryCheck}>Retry security check</button></div>}
        </form>}
  </Modal>
}
