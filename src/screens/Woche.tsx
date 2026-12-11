import { PlusIcon, BookIcon } from '../components/Icons'
import { recipeMeta } from '../recipeMeta'
import { MONTHS, WEEKDAYS, WEEKDAYS_SHORT, addDays, dayKey, fromKey, isoWeek, sameDay, startOfWeek } from '../dates'
import type { FamilyData } from '../useFamilyData'
import { useToday } from '../useToday'

export function Woche({ data, day }: { data: FamilyData; day?: string }) {
  const today = useToday()
  const selected = day ? fromKey(day) : today
  const monday = startOfWeek(selected)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const sunday = days[6]
  const selKey = dayKey(selected)
  const byDay = new Map(data.plan.map((p) => [p.day, p.recipe_id]))
  const recipe = data.recipes?.find((r) => r.id === byDay.get(selKey))
  const planned = days.filter((d) => byDay.get(dayKey(d))).length

  return (
    <>
      <header className="screen-header row" style={{ alignItems: 'flex-end' }}>
        <div>
          <p className="muted small strong">
            KW {isoWeek(selected)} · {monday.getDate()}. {monday.getMonth() !== sunday.getMonth() ? MONTHS[monday.getMonth()] + ' ' : ''}– {sunday.getDate()}. {MONTHS[sunday.getMonth()]}
          </p>
          <h1 className="title-l">Wochenplan</h1>
        </div>
        <a className="pill-link" href="#/rezepte"><BookIcon size={16} /> Rezepte</a>
      </header>

      <div className="week-nav">
        <a className="link small" href={`#/woche/${dayKey(addDays(monday, -7))}`}>← Vorwoche</a>
        <span className="muted small strong">{planned} von 7 geplant</span>
        <a className="link small" href={`#/woche/${dayKey(addDays(monday, 7))}`}>Nächste →</a>
      </div>

      <nav className="week-bar" aria-label="Wochentage">
        {days.map((d, i) => {
          const k = dayKey(d)
          const has = !!byDay.get(k)
          return (
            <a
              key={k}
              href={`#/woche/${k}`}
              className={`week-day${k === selKey ? ' selected' : ''}${sameDay(d, today) ? ' today' : ''}`}
              aria-current={k === selKey ? 'date' : undefined}
            >
              <span className="wd">{WEEKDAYS_SHORT[i]}</span>
              <span className="wn">{d.getDate()}</span>
              <span className={`dot${has ? ' on' : ''}`} aria-hidden="true" />
            </a>
          )
        })}
      </nav>

      <section className="card stack-10" aria-label="Abendessen">
        <div className="row">
          <p className="eyebrow warm">ABENDESSEN · {WEEKDAYS[selected.getDay()].toUpperCase()}</p>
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
            <p className="muted small">Ab Phase 4 landen die Zutaten automatisch auf der Einkaufsliste.</p>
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
    </>
  )
}
