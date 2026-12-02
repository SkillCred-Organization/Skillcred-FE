import type { ReactNode } from 'react'
import { ArrowLeft, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from './Button'
const initials = (name?: string | null) => (name || '').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()

export function PageHeading({ title, description, action, back }: { title: string; description?: string; action?: ReactNode; back?: string }) {
  return <header className="workspace-heading"><div>{back && <Link className="workspace-back" to={back}><ArrowLeft size={20} />Back</Link>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</header>
}
export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`workspace-panel ${className}`}>{children}</section> }
export function PersonAvatar({ name, large = false }: { name?: string | null; large?: boolean }) { return <span className={`person-avatar ${large ? 'person-avatar-large' : ''}`} aria-hidden="true">{initials(name)}</span> }
export function ResourceState({ loading, error, retry }: { loading: boolean; error?: Error; retry: () => void }) {
  if (loading) return <div className="workspace-skeleton" role="status" aria-label="Loading"><div /><div /><div /><span className="sr-only">Loading…</span></div>
  if (error) return <Panel><div className="workspace-empty" role="alert"><TriangleAlert size={32} /><h2>We couldn’t load this page</h2><p>{error.message}</p><Button onClick={retry}>Try again</Button></div></Panel>
  return null
}
export function ErrorNotice({ message }: { message: string }) { return message ? <div className="workspace-error" role="alert"><TriangleAlert size={18} /><span>{message}</span></div> : null }
export function Unavailable({ children }: { children: ReactNode }) { return <p className="workspace-note">{children}</p> }
