import { useEffect, useEffectEvent, useRef } from 'react'

type Turnstile = {
  render: (element: HTMLElement, options: {
    sitekey: string; size: 'flexible'; callback: (token: string) => void
    'expired-callback': () => void; 'error-callback': () => void; 'timeout-callback': () => void
  }) => string
  remove: (id: string) => void
}
declare global { interface Window { turnstile?: Turnstile } }
let sdk: Promise<Turnstile> | undefined
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (sdk) return sdk
  const pending = new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    const fail = () => { clearTimeout(timer); script.remove(); reject(new Error('The security check could not load. Please retry.')) }
    const timer = window.setTimeout(fail, 15000)
    script.onerror = fail
    script.onload = () => {
      clearTimeout(timer)
      if (window.turnstile) resolve(window.turnstile)
      else fail()
    }
    document.head.appendChild(script)
  })
  sdk = pending
  void pending.catch(() => { if (sdk === pending) sdk = undefined })
  return pending
}

export default function TurnstileChallenge({ siteKey, revision, onToken, onError }: {
  siteKey: string; revision: number; onToken: (token: string) => void; onError: (message: string) => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const token = useEffectEvent(onToken)
  const error = useEffectEvent(onError)
  useEffect(() => {
    let cancelled = false
    let client: Turnstile | undefined
    let widget: string | undefined
    loadTurnstile().then(api => {
      if (cancelled || !host.current) return
      client = api
      widget = api.render(host.current, {
        sitekey: siteKey, size: 'flexible',
        callback: value => { if (!cancelled) token(value) },
        'expired-callback': () => { if (!cancelled) { token(''); error('The security check expired. Please retry.') } },
        'timeout-callback': () => { if (!cancelled) { token(''); error('The security check timed out. Please retry.') } },
        'error-callback': () => { if (!cancelled) { token(''); error('The security check failed. Please retry.') } },
      })
    }).catch(cause => { if (!cancelled) error(cause instanceof Error ? cause.message : 'Please retry the security check.') })
    return () => { cancelled = true; if (client && widget !== undefined) client.remove(widget) }
  }, [siteKey, revision])
  return <div ref={host} aria-label="Security check" />
}
