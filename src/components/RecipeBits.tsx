import { ClockIcon } from './Icons'

export function TimeChip({ minutes }: { minutes: number | null }) {
  if (!minutes) return null
  return (
    <span className="chip">
      <ClockIcon size={14} /> {minutes} Min
    </span>
  )
}

export function BackHeader({ href, title, sub }: { href: string; title: string; sub?: string }) {
  return (
    <header className="back-header">
      <a href={href} className="icon-btn" aria-label="Zurück">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M15 6l-6 6 6 6" /></svg>
      </a>
      <div style={{ minWidth: 0 }}>
        <h1 className="title-m">{title}</h1>
        {sub && <p className="muted small">{sub}</p>}
      </div>
    </header>
  )
}
