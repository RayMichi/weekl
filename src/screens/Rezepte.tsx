import { useState } from 'react'
import { BackHeader } from '../components/RecipeBits'
import { recipeMeta } from '../recipeMeta'
import { HeartIcon, LinkIcon, PlusIcon, SearchIcon } from '../components/Icons'
import { allowed } from '../suggest'
import type { Household } from '../supabase'
import type { FamilyData } from '../useFamilyData'

export function Rezepte({ data, household }: { data: FamilyData; household: Household }) {
  const [q, setQ] = useState('')
  const [onlyFavs, setOnlyFavs] = useState(false)
  const all = data.recipes ?? []
  const s = q.trim().toLowerCase()
  const list = all
    .filter((r) => allowed(r, household))
    .filter((r) => !onlyFavs || r.is_favorite)
    .filter((r) => !s || r.name.toLowerCase().includes(s) || r.recipe_ingredients.some((i) => i.name.toLowerCase().includes(s)))
  const hidden = all.filter((r) => !allowed(r, household)).length

  return (
    <>
      <BackHeader href="#/woche" title="Rezepte" sub={`${list.length} ${list.length === 1 ? 'Rezept' : 'Rezepte'}`} />
      <div className="search">
        <SearchIcon />
        <label htmlFor="rq" className="sr-only">Rezept suchen</label>
        <input id="rq" type="search" placeholder="Rezept oder Zutat suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="row gap-8" style={{ justifyContent: 'flex-start' }}>
        <button type="button" className={`toggle-chip${onlyFavs ? ' on' : ''}`} aria-pressed={onlyFavs} onClick={() => setOnlyFavs(!onlyFavs)}>
          <HeartIcon size={14} filled={onlyFavs} /> Nur Favoriten
        </button>
        <a className="toggle-chip" href="#/rezept/neu"><PlusIcon size={14} /> Neu</a>
        <a className="toggle-chip" href="#/rezept/import"><LinkIcon size={14} /> Per Link</a>
      </div>
      <div className="card list">
        {data.recipes === null && <p className="muted small" style={{ padding: 12 }}>Lade …</p>}
        {list.map((r) => (
          <div key={r.id} className="list-row">
            <a href={`#/rezept/${r.id}`} className="list-main">
              <span className="strong">{r.name}</span>
              <span className="muted tiny">{recipeMeta(r)}</span>
            </a>
            <button type="button" className={`heart${r.is_favorite ? ' on' : ''}`} aria-label={r.is_favorite ? 'Aus Favoriten entfernen' : 'Zu Favoriten'} aria-pressed={r.is_favorite} onClick={() => data.toggleFavorite(r)}>
              <HeartIcon filled={r.is_favorite} />
            </button>
          </div>
        ))}
      </div>
      {hidden > 0 && <p className="muted tiny center">{hidden} nicht-vegetarische Rezepte ausgeblendet (Einstellungen → Ernährung).</p>}
    </>
  )
}
