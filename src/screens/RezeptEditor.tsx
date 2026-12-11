import { useState, type FormEvent } from 'react'
import { BackHeader } from '../components/RecipeBits'
import { PlusIcon, TrashIcon } from '../components/Icons'
import { CATEGORIES, TAGS, type Ingredient } from '../types'
import { niceError, type Household } from '../supabase'
import type { FamilyData, RecipeDraft } from '../useFamilyData'
import { go } from '../route'
import { clearImport, readImport } from '../importDraft'

const hostOf = (u: string | null) => {
  try {
    return u ? new URL(u).hostname.replace(/^www\./, '') : 'der Seite'
  } catch {
    return 'der Seite'
  }
}

const empty = (position: number, bio = true): Ingredient => ({ position, name: '', amount: null, unit: '', category: 'Obst & Gemüse', is_bio: bio })

export function RezeptEditor({ data, household, id, day, imported }: { data: FamilyData; household: Household; id: string | null; day?: string; imported?: boolean }) {
  const existing = id ? data.recipes?.find((r) => r.id === id) : undefined
  const [fromLink] = useState(() => (imported && !id ? readImport() : null))
  const [draft, setDraft] = useState<RecipeDraft>(() =>
    fromLink
      ? fromLink.d
      : existing
      ? { ...existing, recipe_ingredients: existing.recipe_ingredients.map((i) => ({ ...i })) }
      : {
          name: '',
          steps: '',
          servings: household.default_servings,
          prep_minutes: 30,
          tags: household.vegetarian ? ['vegetarisch'] : [],
          is_favorite: false,
          source_url: null,
          recipe_ingredients: [0, 1, 2].map((i) => empty(i, household.prefer_bio)),
        },
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (id && !data.recipes) return <p className="muted">Lade …</p>
  if (id && !existing) return <BackHeader href="#/rezepte" title="Rezept nicht gefunden" />

  const set = <K extends keyof RecipeDraft>(k: K, v: RecipeDraft[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const setIng = (idx: number, patch: Partial<Ingredient>) =>
    setDraft((d) => ({ ...d, recipe_ingredients: d.recipe_ingredients.map((i, j) => (j === idx ? { ...i, ...patch } : i)) }))
  const toggleTag = (t: string) => set('tags', draft.tags.includes(t) ? draft.tags.filter((x) => x !== t) : [...draft.tags, t])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const newId = await data.saveRecipe(draft)
      clearImport()
      if (day) {
        const ok = await data.setDinner(day, newId)
        go(ok ? `/woche/${day}` : `/rezept/${newId}`)
      } else go(`/rezept/${newId}`)
    } catch (err) {
      setError(niceError(err))
      setBusy(false)
    }
  }

  async function remove() {
    if (!id || !window.confirm(`„${draft.name}“ wirklich löschen?`)) return
    try {
      await data.deleteRecipe(id)
      go('/rezepte')
    } catch (err) {
      setError(niceError(err))
    }
  }

  return (
    <form className="stack-10" onSubmit={submit}>
      <BackHeader href={id ? `#/rezept/${id}` : day ? `#/waehlen/${day}` : '#/rezepte'} title={id ? 'Rezept bearbeiten' : fromLink ? 'Import prüfen' : 'Neues Rezept'} />
      {fromLink && (
        <div className="card swap-card stack-8">
          <p className="small"><span className="strong">Von {hostOf(draft.source_url)} übernommen.</span> Schau kurz über Zutaten und Kategorien, dann speichern.</p>
          {fromLink.meat.length > 0 && (
            <p className="small error">Achtung, nicht vegetarisch: {fromLink.meat.slice(0, 3).join(', ')}{household.vegetarian ? '. Bei euch wird das Rezept deshalb ausgeblendet, außer du tauschst die Zutat und setzt „vegetarisch“.' : '.'}</p>
          )}
        </div>
      )}

      <section className="card stack-10">
        <label htmlFor="rn" className="strong">Name</label>
        <input id="rn" className="input" required maxLength={120} value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="z. B. Gemüse-Lasagne" />
        <div className="grid-2">
          <div className="stack-8">
            <label htmlFor="rt" className="strong">Zeit (Min)</label>
            <input id="rt" className="input" type="number" inputMode="numeric" min={0} max={1440} value={draft.prep_minutes ?? ''} onChange={(e) => set('prep_minutes', e.target.value ? Number(e.target.value) : null)} />
          </div>
          <div className="stack-8">
            <label htmlFor="rp" className="strong">Portionen</label>
            <input id="rp" className="input" type="number" inputMode="numeric" min={1} max={24} required value={draft.servings} onChange={(e) => set('servings', Number(e.target.value) || 1)} />
          </div>
        </div>
        <span className="strong">Eigenschaften</span>
        <div className="chips">
          {TAGS.map((t) => (
            <button type="button" key={t} className={`toggle-chip${draft.tags.includes(t) ? ' on' : ''}`} aria-pressed={draft.tags.includes(t)} onClick={() => toggleTag(t)}>{t}</button>
          ))}
        </div>
      </section>

      <section className="card stack-10" aria-labelledby="zut">
        <h2 id="zut" className="title-s">Zutaten</h2>
        {draft.recipe_ingredients.map((ing, idx) => (
          <div key={idx} className="ing-edit">
            <div className="ing-edit-row">
              <input aria-label="Menge" className="input sm" inputMode="decimal" placeholder="Menge" value={ing.amount ?? ''} onChange={(e) => {
                const v = e.target.value.replace(',', '.')
                setIng(idx, { amount: v === '' || isNaN(Number(v)) ? null : Number(v) })
              }} />
              <input aria-label="Einheit" className="input sm" placeholder="g, Stk …" value={ing.unit} onChange={(e) => setIng(idx, { unit: e.target.value })} />
              <button type="button" className="icon-btn" aria-label="Zutat entfernen" onClick={() => setDraft((d) => ({ ...d, recipe_ingredients: d.recipe_ingredients.filter((_, j) => j !== idx) }))}>
                <TrashIcon />
              </button>
            </div>
            <input aria-label="Zutat" className="input" placeholder="Zutat" value={ing.name} onChange={(e) => setIng(idx, { name: e.target.value })} />
            <div className="ing-edit-row">
              <select aria-label="Kategorie" className="input sm" value={ing.category} onChange={(e) => setIng(idx, { category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
              <label className="check"><input type="checkbox" checked={ing.is_bio} onChange={(e) => setIng(idx, { is_bio: e.target.checked })} /> Bio</label>
            </div>
          </div>
        ))}
        <button type="button" className="btn btn-dashed" onClick={() => set('recipe_ingredients', [...draft.recipe_ingredients, empty(draft.recipe_ingredients.length, household.prefer_bio)])}>
          <PlusIcon size={18} /> Zutat hinzufügen
        </button>
      </section>

      <section className="card stack-10">
        <label htmlFor="rs" className="title-s">Zubereitung</label>
        <textarea id="rs" className="input textarea" rows={6} value={draft.steps} onChange={(e) => set('steps', e.target.value)} placeholder="Ein Schritt pro Zeile" />
      </section>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Speichere …' : day ? 'Speichern und einplanen' : 'Speichern'}</button>
      {id && <button type="button" className="btn btn-ghost danger" onClick={remove}>Rezept löschen</button>}
    </form>
  )
}
