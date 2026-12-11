import { BackHeader, TimeChip } from '../components/RecipeBits'
import { HeartIcon } from '../components/Icons'
import type { FamilyData } from '../useFamilyData'

function fmt(n: number | null) {
  if (n === null || n === undefined) return ''
  return Number.isInteger(n) ? String(n) : String(n).replace('.', ',')
}

export function RezeptDetail({ data, id }: { data: FamilyData; id: string }) {
  const r = data.recipes?.find((x) => x.id === id)
  if (!data.recipes) return <p className="muted">Lade …</p>
  if (!r) return (<><BackHeader href="#/rezepte" title="Rezept nicht gefunden" /><p className="muted small">Vielleicht wurde es gelöscht.</p></>)

  return (
    <>
      <BackHeader href="#/rezepte" title={r.name} />
      <div className="chips">
        <TimeChip minutes={r.prep_minutes} />
        <span className="chip">{r.servings} Portionen</span>
        {r.tags.map((t) => <span key={t} className="chip">{t}</span>)}
      </div>
      <div className="row gap-8" style={{ justifyContent: 'flex-start' }}>
        <button type="button" className={`toggle-chip${r.is_favorite ? ' on' : ''}`} aria-pressed={r.is_favorite} onClick={() => data.toggleFavorite(r)}>
          <HeartIcon size={14} filled={r.is_favorite} /> {r.is_favorite ? 'Favorit' : 'Als Favorit merken'}
        </button>
        <a className="toggle-chip" href={`#/rezept/${r.id}/bearbeiten`}>Bearbeiten</a>
      </div>

      <section className="card" aria-labelledby="zutaten">
        <h2 id="zutaten" className="title-s" style={{ marginBottom: 8 }}>Zutaten</h2>
        <ul className="ing-list">
          {r.recipe_ingredients.map((i) => (
            <li key={i.position}>
              <span className="ing-amount">{fmt(i.amount)} {i.unit}</span>
              <span className="ing-name">{i.name}</span>
              {i.is_bio && <span className="bio">BIO</span>}
            </li>
          ))}
        </ul>
      </section>

      {r.steps.trim() && (
        <section className="card" aria-labelledby="zubereitung">
          <h2 id="zubereitung" className="title-s" style={{ marginBottom: 8 }}>Zubereitung</h2>
          <ol className="steps">
            {r.steps.split('\n').filter((s) => s.trim()).map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </section>
      )}
      {r.source_url && <a className="link small" href={r.source_url} target="_blank" rel="noreferrer">Originalrezept öffnen</a>}
    </>
  )
}
