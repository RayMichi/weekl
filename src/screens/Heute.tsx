import { useToday } from '../useToday'
import { MONTHS, WEEKDAYS, addDays, greeting, isoWeek } from '../dates'

export function Heute({ name }: { name: string }) {
  const now = useToday()
  const tomorrow = addDays(now, 1)
  return (
    <>
      <header className="screen-header today-header">
        <div>
          <p className="eyebrow accent-text">{greeting(now)}, {name}</p>
          <h1 className="title-xl">{WEEKDAYS[now.getDay()]}</h1>
          <p className="muted">
            {now.getDate()}. {MONTHS[now.getMonth()]} {now.getFullYear()} · KW {isoWeek(now)}
          </p>
        </div>
        <div className="date-badge" aria-hidden="true">
          <span>{MONTHS[now.getMonth()].slice(0, 3).toUpperCase()}</span>
          <strong>{now.getDate()}</strong>
        </div>
      </header>

      <section className="hero-card" aria-label="Abendessen heute">
        <p className="hero-label">HEUTE ABEND</p>
        <h2 className="hero-title">Noch kein Gericht geplant</h2>
        <p className="hero-meta">Im Wochenplan kannst du für jeden Tag ein Abendessen festlegen.</p>
        <a className="btn btn-on-accent" href="#/woche">Gericht wählen</a>
      </section>

      <section className="card" aria-label="Termine heute">
        <div className="card-head">
          <h2 className="title-s">Termine heute</h2>
          <a className="link" href="#/kalender">Kalender</a>
        </div>
        <p className="muted small">Keine Termine. Termine kommen in einer späteren Phase dazu.</p>
      </section>

      <div className="grid-2">
        <a className="card tile" href="#/einkauf">
          <span className="muted small strong">Einkaufsliste</span>
          <span className="tile-big">0 offen</span>
          <span className="link small">Zur Liste →</span>
        </a>
        <a className="card tile" href="#/woche">
          <span className="muted small strong">Morgen, {WEEKDAYS[tomorrow.getDay()]}</span>
          <span className="tile-mid">Noch nichts geplant</span>
          <span className="link small">Woche →</span>
        </a>
      </div>
    </>
  )
}
