import { useEffect, useState } from 'react'
import { Mail } from 'lucide-react'
import InlineAlert from '../../components/ui/InlineAlert'
import Toggle from '../../components/ui/Toggle'
import { useToast } from '../../components/ui/toastContext'
import { getNotificationSettings, updateNotificationSettings } from '../../lib/notifications'

export default function EmailNotificationSettings({ email }: { email?: string }) {
  const toast = useToast()
  const [messages, setMessages] = useState<boolean | null>(null)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    getNotificationSettings()
      .then((r) => {
        if (!cancelled) setMessages(r.settings.email.messages)
      })
      .catch(() => {
        if (!cancelled) setLoadError("We couldn't load your notification settings. Please refresh and try again.")
      })
    return () => {
      cancelled = true
    }
  }, [])

  async function change(next: boolean) {
    const previous = messages
    setMessages(next)
    setSaving(true)
    try {
      const r = await updateNotificationSettings(next)
      setMessages(r.settings.email.messages)
      toast.success('Notification settings saved.')
    } catch {
      setMessages(previous)
      toast.error("Couldn't save your change. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-line bg-white p-5">
      <div>
        <h2 className="text-base font-semibold text-ink">Email notifications</h2>
        <p className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
          <Mail className="size-4" />
          Updates go to {email || 'your email'}. In-app notifications are always on.
        </p>
      </div>
      {loadError && <InlineAlert variant="error" title={loadError} />}
      {messages !== null && (
        <Toggle
          checked={messages}
          onChange={change}
          disabled={saving}
          label="New messages"
          description="Get an email when someone sends you a message through your portfolio."
        />
      )}
      {messages === null && !loadError && <p className="text-sm text-ink-muted">Loading…</p>}
    </section>
  )
}