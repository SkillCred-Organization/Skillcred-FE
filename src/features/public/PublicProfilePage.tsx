import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Award, Code, Link2, Monitor, ShieldCheck, Star, TriangleAlert, UserRound, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import EmptyState from '../../components/ui/EmptyState'
import Skeleton from '../../components/ui/Skeleton'
import { getPublicProfile, getPublicPortfolio } from '../../lib/publicProfile'
import { ApiError } from '../../lib/apiClient'
import type { PublicItem, PublicProfile } from '../../types'
import { initials, publicEmail, publicUrl } from './portfolio'
import './publicProfile.css'
import ContactModal from './ContactModal'
import { trackPortfolioEvent } from '../../lib/portfolioContact'

function SkillTag({ verified, children }: { verified: boolean; children: React.ReactNode }) {
  return <span className={'public-tag ' + (verified ? 'verified' : 'reported')}>{verified ? <ShieldCheck aria-hidden="true" /> : <UserRound aria-hidden="true" />}{children}</span>
}
function ProfileAvatar({ profile }: { profile: PublicProfile }) {
  const url = publicUrl(profile.avatarUrl || '')
  return url ? <img className="public-avatar" src={url} alt="" width={110} height={110} referrerPolicy="no-referrer" /> : <span className="public-avatar" aria-hidden="true">{initials(profile.fullName) || <UserRound />}</span>
}
function ItemList({ title, icon: Icon, items }: { title: string; icon: LucideIcon; items: PublicItem[] }) {
  if (!items.length) return null
  return <section className="public-section"><h2>{title}</h2><ul className="public-item-list">{items.map(item => <li key={item.id}><span className="public-item-icon"><Icon aria-hidden="true" /></span><div><strong>{publicUrl(item.proofLink) ? <a className="public-link" href={publicUrl(item.proofLink)} target="_blank" rel="noopener noreferrer">{item.title}</a> : item.title}</strong>{item.summary && <p>{item.summary}</p>}</div></li>)}</ul></section>
}
function Skills({ profile, compact = false }: { profile: PublicProfile; compact?: boolean }) {
  const groups = [{ verified: true, title: 'Verified skills', skills: profile.skills.filter(skill => skill.verified) }, { verified: false, title: 'Also works with', skills: profile.skills.filter(skill => !skill.verified) }]
  return <section className={compact ? 'public-section' : 'public-panel'}><h2>Skills</h2>{!profile.skills.length && <p className="public-empty">No skills shared yet.</p>}
    {compact ? <ul className="public-item-list">{groups.filter(group => group.skills.length).map(group => <li key={group.title}><span className="public-item-icon"><Star aria-hidden="true" /></span><div><strong>{group.skills.map(skill => skill.name).join(' · ')}</strong><p>{group.verified ? 'Verification recorded on SkillCred' : 'Added by ' + profile.fullName.split(' ')[0]}</p></div><SkillTag verified={group.verified}>{group.verified ? 'Verified' : 'Self-reported'}</SkillTag></li>)}</ul>
      : groups.filter(group => group.skills.length).map(group => <div className="public-skill-group" key={group.title}><h3>{group.title}</h3><ul className="public-tags">{group.skills.map(skill => <li key={skill.name}><span className={'public-tag ' + (group.verified ? 'verified' : '')}>{group.verified && <ShieldCheck aria-hidden="true" />}{skill.name}</span>{skill.tested && <p className="public-skill-score">{skill.tested}{skill.tested === 'Vera' ? typeof skill.score === 'number' && ` · ${skill.score}/1000` : typeof skill.percent === 'number' && ` · ${skill.percent}%`}</p>}{skill.verified && publicUrl(skill.credentialUrl) && <a className="public-link" href={publicUrl(skill.credentialUrl)} target="_blank" rel="noopener noreferrer">View credential<span className="sr-only"> for {skill.name}</span></a>}</li>)}</ul></div>)}
  </section>
}
function FreeProfile({ profile }: { profile: PublicProfile }) {
  const count = profile.skills.filter(skill => skill.verified).length
  const joined = profile.joinedAt ? new Date(profile.joinedAt) : null
  const since = joined && !Number.isNaN(joined.getTime()) ? 'On SkillCred since ' + joined.getFullYear() : ''
  return <>
    <section className="public-panel public-hero public-free-hero"><ProfileAvatar profile={profile} /><div className="public-identity"><h1>{profile.fullName}</h1><p>{[profile.headline, profile.location].filter(Boolean).join(' · ')}</p><div className="public-tags"><span>{[since, count ? `${count} ${count === 1 ? 'skill' : 'skills'} verified` : ''].filter(Boolean).join(' · ')}</span>{count > 0 && <SkillTag verified>Verified</SkillTag>}</div></div></section>
    <section className="public-panel public-labels"><h2>What the labels mean</h2><div><p><SkillTag verified>Verified</SkillTag>verification recorded on SkillCred</p><p><SkillTag verified={false}>Self-reported</SkillTag>added by {profile.fullName.split(' ')[0]}</p></div></section>
    <ItemList title="Projects" icon={Code} items={profile.projects} />
    <ItemList title="Certifications" icon={Award} items={profile.certifications} />
    <Skills profile={profile} compact />
    <ItemList title="Achievements" icon={Star} items={profile.achievements} />
    {publicEmail(profile.email) && <a className="public-link" href={'mailto:' + encodeURIComponent(profile.email)}>Contact {profile.fullName.split(' ')[0]}</a>}
  </>
}
function Cover({ item, index = 0, large = false }: { item: PublicItem; index?: number; large?: boolean }) {
  const Icon = [Code, Users, Monitor][index % 3]
  const url = publicUrl(item.coverUrl)
  return <div className={'public-cover tone-' + index % 3 + (large ? ' case-cover' : '')}>{url ? <img src={url} alt={item.title} loading="lazy" /> : <Icon aria-hidden="true" />}</div>
}
function Career({ title, entries }: { title: string; entries: { title: string; detail: string }[] }) {
  return <section className="public-panel"><h2>{title}</h2>{entries.length ? <ul>{entries.map((entry, index) => <li key={entry.title + index}><h3>{entry.title}</h3><p>{entry.detail}</p></li>)}</ul> : <p className="public-empty">No details shared yet.</p>}</section>
}
function Portfolio({ profile, onContact }: { profile: PublicProfile; onContact: () => void }) {
  const count = profile.skills.filter(skill => skill.verified).length
  const profilePath = '/p/' + encodeURIComponent(profile.handle)
  const links = (profile.links || []).filter(link => publicUrl(link.url))
  const cvUrl = publicUrl(profile.cvUrl)
  return <>
    <section className="public-panel public-hero"><ProfileAvatar profile={profile} /><div className="public-identity"><h1>{profile.fullName}</h1><p>{[profile.headline, profile.location].filter(Boolean).join(' · ')}</p>
      <div className="public-tags">{count > 0 && <span className="public-tag verified"><ShieldCheck aria-hidden="true" />{count} {count === 1 ? 'skill' : 'skills'} verified</span>}{profile.openToWork && <span className="public-tag available">Open to work</span>}<Link className="public-tag" to={profilePath}><Link2 aria-hidden="true" />{window.location.host + profilePath}</Link></div>
      {profile.tagline && <p className="public-tagline">{profile.tagline}</p>}
      {(cvUrl || profile.contactEnabled) && <div className="public-actions">{profile.contactEnabled && <button className="public-button" onClick={onContact}>Contact {profile.fullName.split(' ')[0]}</button>}{cvUrl && <><a className="public-button outline" onClick={() => trackPortfolioEvent(profile.handle, 'cv_download')} href={cvUrl} target="_blank" rel="noopener noreferrer">Download CV<span className="sr-only"> (opens in a new tab)</span></a><span className="public-cv-help">Open the CV, then use its download option.</span></>}</div>}
      {publicEmail(profile.email) && <p className="public-published-email">{profile.email}</p>}
      {links.length > 0 && <nav className="public-socials" aria-label="Social profiles">{links.map(link => <a className="public-link" key={link.url} href={publicUrl(link.url)} target="_blank" rel="noopener noreferrer">{link.label}</a>)}</nav>}
    </div></section>
    <section className="public-panel"><h2>About</h2><p>{profile.bio || 'No introduction shared yet.'}</p></section>
    <Skills profile={profile} />
    <section className="public-panel"><h2>Case studies</h2>{profile.projects.length ? <div className="public-case-grid">{profile.projects.map((item, index) => <article className="public-case-card" key={item.id}><Cover item={item} index={index} /><div className="public-case-copy"><h3>{item.title}</h3><p>{item.summary}</p>{!!item.tools?.length && <p className="public-tools">{item.tools.join(' · ')}</p>}<Link className="public-link" to={profilePath + '/projects/' + encodeURIComponent(item.id)}>Read case study<span className="sr-only">: {item.title}</span></Link></div></article>)}</div> : <p className="public-empty">No case studies shared yet.</p>}</section>
    {(profile.certifications.length > 0 || profile.achievements.length > 0) && <div className="public-career">{profile.certifications.length > 0 && <Career title="Certifications" entries={profile.certifications.map(item => ({ title: item.title, detail: item.summary }))} />}{profile.achievements.length > 0 && <Career title="Achievements" entries={profile.achievements.map(item => ({ title: item.title, detail: item.summary }))} />}</div>}
    <ContactCallout profile={profile} onContact={onContact} />
  </>
}
function CaseStudy({ profile, item, onContact }: { profile: PublicProfile; item: PublicItem; onContact: () => void }) {
  const name = profile.fullName.split(' ')[0] || 'this learner'
  const screenshots = (item.screenshots || []).map(publicUrl).filter((url): url is string => !!url)
  const sections = [{ title: 'The problem', value: item.problem }, { title: 'What I built', value: item.built }, { title: 'Results', value: item.results }]
  return <>
    <Link className="case-back" to={'/p/' + encodeURIComponent(profile.handle)}><ArrowLeft size={16} aria-hidden="true" />Back to {name}’s portfolio</Link>
    <header className="case-heading"><span className="public-tag">Case study</span><h1>{item.title}</h1><p>{item.summary}</p></header>
    <Cover item={item} large />
    <dl className="public-panel case-facts">{item.role && <div><dt>Role</dt><dd>{item.role}</dd></div>}{item.timeline && <div><dt>Timeline</dt><dd>{item.timeline}</dd></div>}{!!item.tools?.length && <div><dt>Tools</dt><dd>{item.tools.join(', ')}</dd></div>}{publicUrl(item.proofLink) && <div><dt>Links</dt><dd><a className="public-link" href={publicUrl(item.proofLink)} target="_blank" rel="noopener noreferrer">View project</a></dd></div>}</dl>
    {sections.some(section => section.value) ? sections.filter(section => section.value).map(section => <section className="public-panel" key={section.title}><h2>{section.title}</h2><p>{section.value}</p></section>) : <section className="public-panel"><h2>About this project</h2><p>The full case study has not been shared yet.</p></section>}
    {screenshots.length > 0 && <div className="case-media">{screenshots.map((url, index) => <img key={url} src={url} alt={item.title + ' screenshot ' + (index + 1)} loading="lazy" />)}</div>}
    {!!item.evidence?.some(link => publicUrl(link.url)) && <section className="public-panel"><h2>Project links</h2><ul className="public-evidence">{item.evidence.filter(link => publicUrl(link.url)).map((link, index) => <li key={index}><a className="public-link" href={publicUrl(link.url)} target="_blank" rel="noopener noreferrer">{link.label || 'View evidence'}</a></li>)}</ul></section>}
    {!!item.teammates?.length && <Career title="Team" entries={item.teammates.map(person => ({ title: person.name, detail: person.role }))} />}
    <ContactCallout profile={profile} onContact={onContact} />
  </>
}
function ContactCallout({ profile, onContact }: { profile: PublicProfile; onContact: () => void }) {
  return profile.contactEnabled ? <section className="public-panel public-contact-cta"><div><h2>Want to work with {profile.fullName.split(' ')[0]}?</h2><p>Send a message to discuss an opportunity.</p></div><button className="public-button" onClick={onContact}>Send a message</button></section> : null
}
function ProfileRequest({ handle, projectId, portfolio }: { handle: string; projectId?: string; portfolio: boolean }) {
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [contact, setContact] = useState(false)
  const openContact = () => { trackPortfolioEvent(handle, 'contact_click'); setContact(true) }
  useEffect(() => {
    let cancelled = false
    const load = portfolio ? getPublicPortfolio : getPublicProfile
    load(handle).then(value => { if (!cancelled) { setProfile(value); setState('ready') } }).catch(error => { if (!cancelled) setState(error instanceof ApiError && error.status === 404 ? 'missing' : 'error') })
    return () => { cancelled = true }
  }, [handle, portfolio, attempt])
  const item = projectId ? profile?.projects.find(project => project.id === projectId) : null
  const missing = state === 'missing' || (state === 'ready' && projectId && (!item || profile?.plan !== 'premium'))
  const premium = portfolio && !projectId
  return <div className="public-page">
    <header className="public-header"><Link to="/"><img src="/logo.svg" alt="SkillCred" /></Link><Link to="/signup">Create your own</Link></header>
    <main className={'public-main' + (premium ? ' is-premium' : '')}>
      {state === 'loading' ? <div role="status" aria-label="Loading profile"><Skeleton className="mb-6 h-48 w-full" /><Skeleton className="h-64 w-full" /></div>
        : missing ? <EmptyState icon={UserRound} title={portfolio ? 'This portfolio isn’t available' : 'This profile isn’t available'} message="It may be private, or the link may be wrong." action={<Link className="public-link" to="/">Go to SkillCred</Link>} />
          : state === 'error' || !profile ? <EmptyState icon={TriangleAlert} title="We couldn’t load this profile" message="Please try again in a moment." action={<button className="public-button" onClick={() => { setState('loading'); setAttempt(value => value + 1) }}>Retry</button>} />
            : projectId && item ? <CaseStudy profile={profile} item={item} onContact={openContact} />
              : premium ? <Portfolio profile={profile} onContact={openContact} />
                : <FreeProfile profile={profile} />}
    </main>
    {contact && profile?.contactEnabled && state === 'ready' && !missing && <ContactModal handle={handle} name={profile.fullName.split(' ')[0]} onClose={() => setContact(false)} onUnavailable={() => { setContact(false); setState('missing') }} />}
  </div>
}
export default function PublicProfilePage({ portfolio = false }: { portfolio?: boolean }) {
  const { handle = '', projectId } = useParams()
  return <ProfileRequest key={`${portfolio}:${handle}`} handle={handle} projectId={projectId} portfolio={portfolio} />
}
