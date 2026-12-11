import { useToday } from '../useToday'
import { MONTHS, WEEKDAYS, addDays, dayKey, greeting, isoWeek } from '../dates'
import { recipeMeta } from '../recipeMeta'
import type { FamilyData } from '../useFamilyData'

export function Heute({ name, data, openItems }: { name: string; data: FamilyData; openItems: number | null }) {
  const now = useToday()
  const tomorrow = addDays(now, 1)
  const find = (d: Date) => {
    const id = data.plan.find((p) => p.day === dayKey(d))?.recipe_id
    return data.recipes?.find((r) => r.id === id)
  }
  const dinner = find(now)
  const next = find(tomorrow)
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
        {dinner ? (
          <>
            <h2 className="hero-title">{dinner.name}</h2>
            <p className="hero-meta">{recipeMeta(dinner)}</p>
            <div className="row gap-8" style={{ justifyContent: 'flex-start' }}>
              <a className="btn btn-on-accent" href={`#/rezept/${dinner.id}`}>Rezept ansehen</a>
              <a className="btn btn-outline-on-accent" href={`#/waehlen/${dayKey(now)}`}>Tauschen</a>
            </div>
          </>
        ) : (
          <>
            <h2 className="hero-title">{data.recipes === null ? 'Lade …' : 'Noch kein Gericht geplant'}</h2>
            <a className="btn btn-on-accent" href={`#/waehlen/${dayKey(now)}`}>Gericht wählen</a>
          </>
        )}
      </section>

      <section className="card" aria-label="Termine heute">
        <div className="card-head">
          <h2 className="title-s">Termine heute</h2>
          <a className="link" href="#/kalender">Kalender</a>
        </div>
        <p className="muted small">Termine kommen in Phase 7.</p>
      </section>

      <div className="grid-2">
        <a className="card tile" href="#/einkauf">
          <span className="muted small strong">Einkaufsliste</span>
          <span className="tile-big">{openItems === null ? '…' : `${openItems} offen`}</span>
          <span className="link small">Zur Liste →</span>
        </a>
        <a className="card tile" href={`#/woche/${dayKey(tomorrow)}`}>
          <span className="muted small strong">Morgen, {WEEKDAYS[tomorrow.getDay()]}</span>
          <span className="tile-mid">{next ? next.name : 'Noch nichts geplant'}</span>
          <span className="link small">Woche →</span>
        </a>
      </div>
    </>
  )
}
