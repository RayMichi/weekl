import { useToday } from '../useToday'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, PlusIcon } from '../components/Icons'
import { MONTHS, WEEKDAYS, WEEKDAYS_SHORT, addDays, dayKey, fromKey, sameDay, startOfWeek } from '../dates'
import type { FamilyData } from '../useFamilyData'
import { BowlIcon } from '../components/Icons'
import type { EventsData } from '../useEvents'
import { eventColor, eventsOn } from '../events'
import { EventList } from '../components/EventList'
import { go, replace } from '../route'

export function Kalender({ data, ev, myId, day }: { data: FamilyData; ev: EventsData; myId: string | undefined; day?: string }) {
  const today = useToday()
  const selected = day ? fromKey(day) : today
  const [month, setMonth] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1))
  const setSelected = (d: Date) => {
    replace(`/kalender/${dayKey(d)}`)
    if (d.getMonth() !== month.getMonth() || d.getFullYear() !== month.getFullYear()) setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
  }
  const events = ev.events ?? []
  const selEvents = eventsOn(events, selected)

  const gridStart = startOfWeek(month)
  const lastOfMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0)
  const weeks = Math.ceil(((lastOfMonth.getTime() - gridStart.getTime()) / 86400000 + 1) / 7)
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i))

  const planned = new Map(data.plan.map((p) => [p.day, p.recipe_id]))
  const selDinner = data.recipes?.find((r) => r.id === planned.get(dayKey(selected)))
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
                <span className="ev-dots" aria-hidden="true">
                  {planned.get(dayKey(d)) && <i style={{ background: 'var(--muted)' }} />}
                  {eventsOn(events, d)
                    .slice(0, 3)
                    .map((e) => (
                      <i key={e.id} style={{ background: eventColor(e, ev.people, myId) }} />
                    ))}
                </span>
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
        <a className="card row gap-8 dinner-row" href={selDinner ? `#/rezept/${selDinner.id}` : `#/waehlen/${dayKey(selected)}`}>
          <span className="empty-icon sm"><BowlIcon /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="muted tiny strong" style={{ display: 'block' }}>Abendessen</span>
            <span className="strong">{selDinner ? selDinner.name : 'Noch nichts geplant'}</span>
          </span>
        </a>
        <EventList people={ev.people} myId={myId} events={selEvents} day={dayKey(selected)} empty={ev.events === null ? 'Lade …' : 'Keine Termine an diesem Tag.'} />
      </section>

      <button type="button" className="fab" onClick={() => go(`/termin/neu?tag=${dayKey(selected)}`)}>
        <PlusIcon />
        Termin
      </button>
    </>
  )
}
