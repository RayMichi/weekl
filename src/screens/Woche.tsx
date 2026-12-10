import { useToday } from '../useToday'
import { useState } from 'react'
import { PlusIcon } from '../components/Icons'
import { MONTHS, WEEKDAYS, WEEKDAYS_SHORT, addDays, isoWeek, sameDay, startOfWeek } from '../dates'

export function Woche() {
  const today = useToday()
  const monday = startOfWeek(today)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const [selected, setSelected] = useState(() => days.findIndex((d) => sameDay(d, today)))
  const sunday = days[6]
  const sel = days[selected]

  return (
    <>
      <header className="screen-header">
        <p className="muted small strong">
          KW {isoWeek(today)} · {monday.getDate()}. {monday.getMonth() !== sunday.getMonth() ? MONTHS[monday.getMonth()] + ' ' : ''}– {sunday.getDate()}. {MONTHS[sunday.getMonth()]}
        </p>
        <h1 className="title-l">Wochenplan</h1>
      </header>

      <nav className="week-bar" aria-label="Wochentage">
        {days.map((d, i) => (
          <button
            type="button"
            key={i}
            className={`week-day${i === selected ? ' selected' : ''}${sameDay(d, today) ? ' today' : ''}`}
            aria-pressed={i === selected}
            onClick={() => setSelected(i)}
          >
            <span className="wd">{WEEKDAYS_SHORT[i]}</span>
            <span className="wn">{d.getDate()}</span>
          </button>
        ))}
      </nav>

      <section className="card stack-10" aria-label="Abendessen">
        <p className="eyebrow warm">ABENDESSEN · {WEEKDAYS[sel.getDay()].toUpperCase()}</p>
        <h2 className="title-m">Noch kein Gericht</h2>
        <p className="muted small">Rezepte, Vorschläge und KI-Hilfe kommen in Phase 3 und 6.</p>
        <button type="button" className="btn btn-soft" disabled>
          Gericht wählen
        </button>
      </section>

      <section className="stack-8" aria-label="Termine">
        <h2 className="title-s">Termine</h2>
        <p className="muted small">Keine Termine.</p>
        <button type="button" className="btn btn-dashed" disabled>
          <PlusIcon size={18} /> Termin hinzufügen
        </button>
      </section>
    </>
  )
}
