import { PlusIcon, BookIcon } from '../components/Icons'
import { recipeMeta } from '../recipeMeta'
import { useRef, useState, type PointerEvent } from 'react'
import { MONTHS, WEEKDAYS, WEEKDAYS_SHORT, addDays, dayKey, fromKey, sameDay, startOfWeek } from '../dates'
import { go } from '../route'
import type { FamilyData } from '../useFamilyData'
import type { EventsData } from '../useEvents'
import { eventsOn } from '../events'
import { EventList } from '../components/EventList'
import { useToday } from '../useToday'

export function Woche({ data, ev, myId, day }: { data: FamilyData; ev: EventsData; myId: string | undefined; day?: string }) {
  const today = useToday()
  const selected = day ? fromKey(day) : today
  const monday = startOfWeek(selected)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const selKey = dayKey(selected)
  const byDay = new Map(data.plan.map((p) => [p.day, p.recipe_id]))
  const recipe = data.recipes?.find((r) => r.id === byDay.get(selKey))
  const planned = days.filter((d) => byDay.get(dayKey(d))).length

  return (
    <>
      <WeekStrip
        key={dayKey(monday)}
        monday={monday}
        selKey={selKey}
        today={today}
        planned={(k) => !!byDay.get(k)}
        onSwipe={(dir) => go(`/woche/${dayKey(addDays(selected, dir * 7))}`)}
      />

      <section className="card stack-10" aria-label="Abendessen">
        <div className="row">
          <p className="eyebrow warm">ABENDESSEN · {WEEKDAYS[selected.getDay()].toUpperCase()}, {selected.getDate()}. {MONTHS[selected.getMonth()].toUpperCase()}</p>
          {recipe && <a className="small-btn" href={`#/waehlen/${selKey}`}>Ändern</a>}
        </div>
        {data.recipes === null ? (
          <p className="muted small">Lade …</p>
        ) : recipe ? (
          <>
            <a href={`#/rezept/${recipe.id}`} className="dish-link">
              <h2 className="title-m">{recipe.name}</h2>
            </a>
            <p className="muted small">{recipeMeta(recipe)}</p>
            <div className="chips">
              {recipe.recipe_ingredients.slice(0, 8).map((i) => (
                <span key={i.position} className="chip">{i.name}</span>
              ))}
              {recipe.recipe_ingredients.length > 8 && <span className="chip">+{recipe.recipe_ingredients.length - 8}</span>}
            </div>
            <a className="link small" href="#/einkauf">Zutaten stehen auf der Einkaufsliste →</a>
          </>
        ) : (
          <>
            <h2 className="title-m">Noch kein Gericht</h2>
            <a className="btn btn-primary" href={`#/waehlen/${selKey}`}>Gericht wählen</a>
          </>
        )}
      </section>

      <section className="stack-8" aria-label="Termine">
        <h2 className="title-s">Termine</h2>
        <EventList people={ev.people} myId={myId} events={eventsOn(ev.events ?? [], selected)} day={selKey} empty={ev.events === null ? 'Lade …' : 'Keine Termine an diesem Tag.'} />
        <a className="btn btn-dashed" href={`#/termin/neu?tag=${selKey}`}>
          <PlusIcon size={18} /> Termin hinzufügen
        </a>
      </section>

      <a className="card rezepte-link" href="#/rezepte">
        <BookIcon size={18} />
        <span className="strong">Alle Rezepte</span>
        <span className="muted small" style={{ marginLeft: 'auto' }}>{planned} von 7 Tagen geplant</span>
      </a>
    </>
  )
}

type StripProps = {
  monday: Date
  selKey: string
  today: Date
  planned: (key: string) => boolean
  onSwipe: (dir: -1 | 1) => void
}

/**
 * Tagesleiste als Karussell: Vor- und Folgewoche liegen links und rechts daneben,
 * laufen beim Wischen mit dem Finger mit und rasten beim Loslassen auf einer Woche ein.
 */
function WeekStrip({ monday, selKey, today, planned, onSwipe }: StripProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const moved = useRef(false)
  const samples = useRef<{ x: number; t: number }[]>([])
  const [dx, setDx] = useState(0)
  const [settle, setSettle] = useState<-1 | 0 | 1 | null>(null)

  function down(e: PointerEvent) {
    if (settle !== null) return
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    moved.current = false
    samples.current = [{ x: e.clientX, t: e.timeStamp }]
  }
  function move(e: PointerEvent) {
    const s = start.current
    if (!s || s.id !== e.pointerId) return
    const x = e.clientX - s.x
    const y = e.clientY - s.y
    if (!moved.current) {
      if (Math.abs(y) > 10 && Math.abs(y) > Math.abs(x)) {
        start.current = null
        return
      }
      if (Math.abs(x) > 6) {
        moved.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
      }
    }
    if (moved.current) {
      samples.current.push({ x: e.clientX, t: e.timeStamp })
      if (samples.current.length > 5) samples.current.shift()
      setDx(x)
    }
  }
  function up(e: PointerEvent) {
    const s = start.current
    start.current = null
    if (!s || !moved.current) return
    const width = wrap.current?.offsetWidth ?? 360
    const x = e.clientX - s.x
    const first = samples.current[0]
    const dt = e.timeStamp - first.t
    const v = dt > 0 ? (e.clientX - first.x) / dt : 0 // px pro ms
    let dir: -1 | 0 | 1 = 0
    if (x < -width * 0.3 || v < -0.4) dir = 1
    else if (x > width * 0.3 || v > 0.4) dir = -1
    setSettle(dir)
    setDx(0)
    // Falls kein transitionend kommt (z. B. Finger wieder am Startpunkt), trotzdem abschließen
    window.setTimeout(() => finish(dir), 450)
  }
  const finished = useRef(false)
  function finish(dir: -1 | 0 | 1) {
    if (finished.current) return
    if (dir === 0) {
      setSettle(null)
      return
    }
    finished.current = true
    onSwipe(dir)
  }
  function done() {
    if (settle !== null) finish(settle)
  }

  const pos = settle !== null ? `${(-1 - settle) * (100 / 3)}%` : `calc(${-100 / 3}% + ${dx}px)`
  const weeks = [-7, 0, 7].map((o) => addDays(monday, o))

  return (
    <div className="week-wrap" ref={wrap}>
      <div
        className={`week-track${settle !== null ? ' settling' : ''}`}
        style={{ transform: `translate3d(${pos}, 0, 0)` }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onTransitionEnd={done}
        onClickCapture={(e) => {
          if (moved.current) {
            e.preventDefault()
            e.stopPropagation()
            moved.current = false
          }
        }}
      >
        {weeks.map((wMonday, w) => (
          <nav key={w} className="week-bar" aria-label="Wochentage, zum Wechseln der Woche wischen" aria-hidden={w !== 1 || undefined}>
            {Array.from({ length: 7 }, (_, i) => {
              const d = addDays(wMonday, i)
              const k = dayKey(d)
              return (
                <a
                  key={k}
                  href={`#/woche/${k}`}
                  tabIndex={w === 1 ? undefined : -1}
                  draggable={false}
                  className={`week-day${k === selKey ? ' selected' : ''}${sameDay(d, today) ? ' today' : ''}`}
                  aria-current={k === selKey ? 'date' : undefined}
                >
                  <span className="wd">{WEEKDAYS_SHORT[i]}</span>
                  <span className="wn">{d.getDate()}</span>
                  <span className={`dot${planned(k) ? ' on' : ''}`} aria-hidden="true" />
                </a>
              )
            })}
          </nav>
        ))}
      </div>
    </div>
  )
}
