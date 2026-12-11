import { PlusIcon, BookIcon } from '../components/Icons'
import { recipeMeta } from '../recipeMeta'
import { useRef, useState, type PointerEvent } from 'react'
import { MONTHS, WEEKDAYS, WEEKDAYS_SHORT, addDays, dayKey, fromKey, sameDay, startOfWeek } from '../dates'
import { go } from '../route'
import type { FamilyData } from '../useFamilyData'
import { useToday } from '../useToday'

export function Woche({ data, day }: { data: FamilyData; day?: string }) {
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
        days={days}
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
        <p className="muted small">Termine kommen in Phase 7.</p>
        <button type="button" className="btn btn-dashed" disabled>
          <PlusIcon size={18} /> Termin hinzufügen
        </button>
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
  days: Date[]
  selKey: string
  today: Date
  planned: (key: string) => boolean
  onSwipe: (dir: -1 | 1) => void
}

/** Tagesleiste: nach links/rechts wischen wechselt die Woche. */
function WeekStrip({ days, selKey, today, planned, onSwipe }: StripProps) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const moved = useRef(false)
  const [dx, setDx] = useState(0)

  function down(e: PointerEvent) {
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    moved.current = false
  }
  function move(e: PointerEvent) {
    const s = start.current
    if (!s || s.id !== e.pointerId) return
    const x = e.clientX - s.x
    const y = e.clientY - s.y
    if (!moved.current && Math.abs(x) > 8 && Math.abs(x) > Math.abs(y)) {
      moved.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (moved.current) setDx(x)
  }
  function up(e: PointerEvent) {
    const s = start.current
    start.current = null
    if (!s || !moved.current) return setDx(0)
    const x = e.clientX - s.x
    setDx(0)
    if (Math.abs(x) > 50) onSwipe(x < 0 ? 1 : -1)
  }

  return (
    <nav
      className={`week-bar${dx ? ' dragging' : ''}`}
      aria-label="Wochentage, zum Wechseln der Woche wischen"
      style={{ transform: dx ? `translateX(${dx * 0.6}px)` : undefined, opacity: dx ? 1 - Math.min(Math.abs(dx) / 400, 0.4) : undefined }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClickCapture={(e) => {
        if (moved.current) {
          e.preventDefault()
          e.stopPropagation()
          moved.current = false
        }
      }}
    >
      {days.map((d, i) => {
        const k = dayKey(d)
        return (
          <a
            key={k}
            href={`#/woche/${k}`}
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
  )
}
