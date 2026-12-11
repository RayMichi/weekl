import { useState, type FormEvent } from 'react'
import { BackHeader } from '../components/RecipeBits'
import { PlusIcon, TrashIcon } from '../components/Icons'
import type { Shopping } from '../useShopping'

export function Vorrat({ shop }: { shop: Shopping }) {
  const [name, setName] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    await shop.addPantry(name)
    setName('')
  }
  return (
    <>
      <BackHeader href="#/einkauf" title="Vorrat" sub="Hab ich immer da: kommt nicht auf die Liste" />
      <form className="add-row" onSubmit={submit}>
        <label htmlFor="vn" className="sr-only">Zum Vorrat hinzufügen</label>
        <input id="vn" className="input" placeholder="z. B. Senf" value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="icon-btn solid" aria-label="Hinzufügen"><PlusIcon /></button>
      </form>
      <div className="card list">
        {shop.pantry.length === 0 && <p className="muted small" style={{ padding: 12 }}>Noch nichts im Vorrat.</p>}
        {shop.pantry.map((p) => (
          <div key={p} className="list-row">
            <span className="strong">{p}</span>
            <button type="button" className="heart" aria-label={`${p} aus dem Vorrat entfernen`} onClick={() => shop.removePantry(p)}>
              <TrashIcon />
            </button>
          </div>
        ))}
      </div>
      <p className="muted tiny">Tipp: Auf der Einkaufsliste kannst du bei jeder Zutat auf „Vorrat" tippen.</p>
    </>
  )
}
