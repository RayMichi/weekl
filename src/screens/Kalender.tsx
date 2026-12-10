import { useToday } from '../useToday'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, PlusIcon } from '../components/Icons'
import { MONTHS, WEEKDAYS, WEEKDAYS_SHORT, addDays, sameDay, startOfWeek } from '../dates'

export function Kalender() {
  const today = useToday()
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selected, setSelected] = useState(today)

  const gridStart = startOfWeek(month)
  const lastOfMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const weeks = Math.ceil(((lastOfMonth.getTime() - gridStart.getTime()) / 86400000 + 1) / 7)
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i))

  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))

  return (
    <>
      <header className="screen-header row">
        <h1 className="title-l">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </h1>
        <div className="row gap-8">
          <button type="button" className="icon-btn" aria-label="Vorheriger Monat" onClick={() => shift(-1)}>
            <ChevronLeft />
          </button>
          <button type="button" className="icon-btn" aria-label="Nächster Monat" onClick={() => shift(1)}>
            <ChevronRight />
          </button>
        </div>
      </header>

      <section className="card month" aria-label="Monatsansicht">
        <div className="month-grid month-head">
          {WEEKDAYS_SHORT.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="month-grid">
          {days.map((d) => {
            const inMonth = d.getMonth() === month.getMonth()
            const cls = ['day', inMonth ? '' : 'out', sameDay(d, today) ? 'today' : '', sameDay(d, selected) ? 'selected' : '']
              .filter(Boolean)
              .join(' ')
            return (
              <button
                type="button"
                key={d.toISOString()}
                className={cls}
                aria-label={`${d.getDate()}. ${MONTHS[d.getMonth()]}`}
                aria-pressed={sameDay(d, selected)}
                onClick={() => setSelected(d)}
              >
                <span className="day-num">{d.getDate()}</span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="stack-10" aria-label="Ausgewählter Tag">
        <h2 className="title-s">
          {WEEKDAYS[selected.getDay()].slice(0, 2)}, {selected.getDate()}. {MONTHS[selected.getMonth()]}
          {sameDay(selected, today) ? ' · Heute' : ''}
        </h2>
        <p className="muted small">Noch keine Termine. Eintragen geht ab einer späteren Phase.</p>
      </section>

      <button type="button" className="fab" disabled title="Kommt in einer späteren Phase">
        <PlusIcon />
        Termin
      </button>
    </>
  )
}
