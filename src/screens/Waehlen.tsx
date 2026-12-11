import { useMemo, useState } from 'react'
import { BackHeader } from '../components/RecipeBits'
import { recipeMeta } from '../recipeMeta'
import { HeartIcon, LinkIcon, PlusIcon, SearchIcon, SparkleIcon } from '../components/Icons'
import { MONTHS, WEEKDAYS, daysBetween, fromKey, weeksAgoText } from '../dates'
import { allowed, lastEaten, suggestions } from '../suggest'
import type { Household } from '../supabase'
import type { FamilyData } from '../useFamilyData'
import { go } from '../route'

/** Chefkoch-Suche; bei vegetarischen Familien mit dem Zusatz „vegetarisch“. */
function chefkochUrl(q: string, vegetarian: boolean) {
  const term = vegetarian && !/vegetarisch|vegan/i.test(q) ? `${q} vegetarisch` : q
  return `https://www.chefkoch.de/rs/s0/${encodeURIComponent(term)}/Rezepte.html`
}

export function Waehlen({ data, household, day }: { data: FamilyData; household: Household; day: string }) {
  const [q, setQ] = useState('')
  const date = fromKey(day)
  const recipes = data.recipes ?? []
  const current = data.plan.find((p) => p.day === day)?.recipe_id ?? null
  const visible = recipes.filter((r) => allowed(r, household))
  const sugg = useMemo(() => suggestions(data.recipes ?? [], data.plan, household, day), [data.recipes, data.plan, household, day])
  const last = lastEaten(data.plan, date)
  const favs = visible.filter((r) => r.is_favorite)
  const old = visible
    .filter((r) => last.has(r.id))
    .map((r) => ({ r, age: daysBetween(fromKey(last.get(r.id)!), date) }))
    .filter((x) => x.age >= 21)
    .sort((a, b) => b.age - a.age)
    .slice(0, 4)
  const search = q.trim().toLowerCase()
  const results = search
    ? visible.filter((r) => r.name.toLowerCase().includes(search) || r.recipe_ingredients.some((i) => i.name.toLowerCase().includes(search)))
    : []

  async function pick(id: string | null) {
    if (await data.setDinner(day, id)) go(`/woche/${day}`)
  }

  return (
    <>
      <BackHeader href={`#/woche/${day}`} title="Gericht wählen" sub={`${WEEKDAYS[date.getDay()]}, ${date.getDate()}. ${MONTHS[date.getMonth()]}`} />

      {data.error && <p className="error small" role="alert">Speichern hat nicht geklappt: {data.error}</p>}

      <div className="search">
        <SearchIcon />
        <label htmlFor="q" className="sr-only">Rezept suchen</label>
        <input id="q" type="search" placeholder="Rezept oder Zutat suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {search ? (
        <section className="stack-8" aria-label="Suchergebnisse">
          <h2 className="title-s">{results.length ? `${results.length} Treffer` : 'Nichts gefunden'}</h2>
          {results.map((r) => (
            <div key={r.id} className={`card pick${r.id === current ? ' on' : ''}`}>
              <div className="pick-text">
                <span className="strong">{r.name}</span>
                <span className="muted tiny">{recipeMeta(r)}</span>
              </div>
              <button type="button" className="small-btn solid" onClick={() => pick(r.id)}>{r.id === current ? 'Gewählt ✓' : 'Wählen'}</button>
            </div>
          ))}
          <a className="btn btn-soft" href={chefkochUrl(q.trim(), household.vegetarian)} target="_blank" rel="noreferrer">
            <SearchIcon /> Auf Chefkoch nach „{q.trim()}“ suchen
          </a>
          <a className="btn btn-dashed" href={`#/rezept/import?tag=${day}`}><LinkIcon size={18} /> Rezept per Link importieren</a>
          <p className="muted tiny center">Rezept gefunden? Link kopieren, zurück in Weekl und „Rezept per Link importieren“ tippen.</p>
          <a className="btn btn-dashed" href={`#/rezept/neu?tag=${day}`}><PlusIcon size={18} /> Neues Rezept anlegen</a>
        </section>
      ) : (
        <>
          <section className="stack-8" aria-label="Vorschläge">
            <h2 className="title-s">Vorschläge</h2>
            {data.recipes === null && <p className="muted small">Lade …</p>}
            {sugg.map(({ recipe: r, why }) => (
              <div key={r.id} className={`card pick${r.id === current ? ' on' : ''}`}>
                <div className="pick-text">
                  <span className="why">{why}</span>
                  <a href={`#/rezept/${r.id}`} className="strong dish-link">{r.name}</a>
                  <span className="muted tiny">{recipeMeta(r)}</span>
                </div>
                <button type="button" className="small-btn solid" onClick={() => pick(r.id)}>{r.id === current ? 'Gewählt ✓' : 'Wählen'}</button>
              </div>
            ))}
          </section>

          <div className="card ai-teaser">
            <SparkleIcon />
            <p className="small"><span className="strong">KI-Ideen und Kochbuch-Fotos</span><br /><span className="muted">kommen in Phase 6</span></p>
          </div>

          {favs.length > 0 && (
            <section className="stack-8" aria-label="Favoriten">
              <h2 className="title-s">Favoriten</h2>
              <div className="chips">
                {favs.map((r) => (
                  <button type="button" key={r.id} className="fav-chip" onClick={() => pick(r.id)}>
                    <HeartIcon size={14} filled /> {r.name}
                  </button>
                ))}
              </div>
            </section>
          )}

          {old.length > 0 && (
            <section className="stack-8" aria-label="Lange nicht gegessen">
              <h2 className="title-s">Lange nicht gegessen</h2>
              <div className="card list">
                {old.map(({ r, age }) => (
                  <button type="button" key={r.id} className="list-row" onClick={() => pick(r.id)}>
                    <span className="strong">{r.name}</span>
                    <span className="muted tiny">{weeksAgoText(age)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="stack-8">
            <a className="btn btn-soft" href="#/rezepte">Alle Rezepte ansehen</a>
            <a className="btn btn-dashed" href={`#/rezept/neu?tag=${day}`}><PlusIcon size={18} /> Neues Rezept anlegen</a>
            <a className="btn btn-dashed" href={`#/rezept/import?tag=${day}`}><LinkIcon size={18} /> Rezept per Link importieren</a>
            {current && <button type="button" className="btn btn-ghost" onClick={() => pick(null)}>Gericht für diesen Tag entfernen</button>}
          </div>
        </>
      )}
    </>
  )
}
