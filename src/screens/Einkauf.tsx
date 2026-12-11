import { useState, type FormEvent } from 'react'
import { BagIcon, PlusIcon, TrashIcon } from '../components/Icons'
import { CATEGORIES } from '../types'
import type { Household } from '../supabase'
import type { Shopping, ShoppingItem } from '../useShopping'

function fmt(i: ShoppingItem) {
  if (i.amount === null) return i.unit
  const n = Number.isInteger(Number(i.amount)) ? String(Number(i.amount)) : String(Number(i.amount)).replace('.', ',')
  return `${n} ${i.unit}`.trim()
}

function Row({ item, shop }: { item: ShoppingItem; shop: Shopping }) {
  const id = `si-${item.id}`
  return (
    <div className={`shop-row${item.done ? ' done' : ''}`}>
      <input id={id} type="checkbox" checked={item.done} onChange={() => shop.toggle(item)} />
      <label htmlFor={id} className="shop-text">
        <span className="shop-name">{item.name}</span>
        {item.source === 'plan' && item.recipe_names.length > 0 && (
          <span className="muted tiny">für {item.recipe_names.join(', ')}</span>
        )}
        {item.replaced_from && <span className="swap tiny">statt {item.replaced_from}</span>}
      </label>
      {item.is_bio && <span className="bio">BIO</span>}
      <span className="shop-amount">{fmt(item)}</span>
      {item.source === 'plan' ? (
        <button type="button" className="mini" title="Hab ich immer da" aria-label={`${item.name} in den Vorrat`} onClick={() => shop.addPantry(item.name)}>
          Vorrat
        </button>
      ) : (
        <button type="button" className="mini icon" aria-label={`${item.name} löschen`} onClick={() => shop.remove(item)}>
          <TrashIcon size={16} />
        </button>
      )}
    </div>
  )
}

export function Einkauf({ shop, household }: { shop: Shopping; household: Household }) {
  const [text, setText] = useState('')
  const [showDone, setShowDone] = useState(false)
  const items = shop.items ?? []
  const open = items.filter((i) => !i.done)
  const done = items.filter((i) => i.done)
  const swaps = open.filter((i) => i.replaced_from)
  const groups = [...CATEGORIES, ...new Set(open.map((i) => i.category).filter((c) => !(CATEGORIES as readonly string[]).includes(c)))]
    .map((c) => ({ c, list: open.filter((i) => i.category === c).sort((a, b) => a.name.localeCompare(b.name, 'de')) }))
    .filter((g) => g.list.length)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    await shop.add(text)
    setText('')
  }

  return (
    <>
      <header className="screen-header row" style={{ alignItems: 'flex-end' }}>
        <div>
          <p className="muted small strong">Für die nächsten {household.shopping_days} Tage</p>
          <h1 className="title-l">Einkaufsliste</h1>
        </div>
        <p className="accent-text strong small" style={{ marginBottom: 4 }}>{open.length} offen</p>
      </header>

      <form className="add-row" onSubmit={submit}>
        <label htmlFor="neu" className="sr-only">Artikel hinzufügen</label>
        <input id="neu" className="input" placeholder="z. B. 2 Bananen oder Klopapier" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="icon-btn solid" aria-label="Hinzufügen"><PlusIcon /></button>
      </form>

      {shop.error && <p className="error small" role="alert">{shop.error}</p>}

      {swaps.length > 0 && (
        <section className="swap-card" aria-label="Qualitäts-Check">
          <p className="small"><span className="strong">Qualitäts-Check:</span> {swaps.length === 1 ? '1 Zutat wurde' : `${swaps.length} Zutaten wurden`} nach euren Regeln ersetzt, z. B. {swaps[0].replaced_from} → {swaps[0].name}.</p>
        </section>
      )}

      {shop.items === null ? (
        <p className="muted small">Lade …</p>
      ) : open.length === 0 ? (
        <section className="card empty">
          <span className="empty-icon"><BagIcon size={28} /></span>
          <h2 className="title-s">Alles erledigt</h2>
          <p className="muted small">Plan Gerichte für die nächsten Tage, dann landen die Zutaten hier automatisch. Eigene Artikel trägst du oben ein.</p>
          <a className="btn btn-soft" href="#/woche">Zum Wochenplan</a>
        </section>
      ) : (
        groups.map((g) => (
          <section key={g.c} className="card shop-group" aria-label={g.c}>
            <h2 className="section-label">{g.c.toUpperCase()}</h2>
            {g.list.map((i) => <Row key={i.id} item={i} shop={shop} />)}
          </section>
        ))
      )}

      {done.length > 0 && (
        <section className="stack-8">
          <button type="button" className="btn btn-ghost" onClick={() => setShowDone(!showDone)} aria-expanded={showDone}>
            {showDone ? 'Erledigte ausblenden' : `${done.length} erledigt anzeigen`}
          </button>
          {showDone && (
            <div className="card shop-group">
              {done.map((i) => <Row key={i.id} item={i} shop={shop} />)}
              {done.some((i) => i.source === 'manual') && (
                <button type="button" className="btn btn-ghost" onClick={() => shop.clearDone()}>Erledigte eigene Artikel löschen</button>
              )}
            </div>
          )}
        </section>
      )}

      <a className="btn btn-soft" href="#/vorrat">Vorrat verwalten ({shop.pantry.length})</a>
    </>
  )
}
