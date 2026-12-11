import { useRef, useState, type FormEvent } from 'react'
import { BackHeader } from '../components/RecipeBits'
import { hasMeat, storeImport, toDraft, type ImportedRecipe } from '../importDraft'
import { go } from '../route'
import { supabase, type Household } from '../supabase'

export function RezeptImport({ household, day }: { household: Household; day?: string }) {
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const canPaste = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText

  async function paste() {
    setError('')
    try {
      // iOS zeigt hier kurz eine „Einsetzen“-Blase, die angetippt werden muss
      const t = (await navigator.clipboard.readText()).trim()
      const link = t.match(/https?:\/\/\S+/)?.[0]
      if (!link) return setError('In der Zwischenablage ist kein Link. Kopier in Safari zuerst die Adresse des Rezepts.')
      setUrl(link)
      importLink(link)
    } catch {
      input.current?.focus()
      setError('Das Einfügen per Knopf hat dein Handy blockiert. Tipp ins Feld, halt kurz gedrückt und wähl „Einsetzen“.')
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    importLink(url)
  }

  async function importLink(raw: string) {
    const link = raw.trim().match(/https?:\/\/\S+/)?.[0]
    if (!link) return setError('Bitte füg einen Link ein, der mit https:// beginnt.')
    setBusy(true)
    setError('')
    try {
      const { data } = await supabase.auth.getSession()
      const res = await fetch('/api/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ url: link }),
      })
      const json = await res.json().catch(() => ({ error: 'Der Import-Dienst ist gerade nicht erreichbar.' }))
      if (!res.ok) throw new Error(json.error ?? 'Import fehlgeschlagen.')
      const r = json as ImportedRecipe
      if (r.ingredients.length === 0) throw new Error('Das Rezept hat keine Zutatenliste, die ich lesen kann.')
      storeImport(toDraft(r, household), hasMeat(r))
      go(`/rezept/neu?import=1${day ? `&tag=${day}` : ''}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  return (
    <form className="stack-10" onSubmit={submit}>
      <BackHeader href={day ? `#/waehlen/${day}` : '#/rezepte'} title="Rezept per Link" sub="Funktioniert mit den meisten Rezeptseiten" />
      <section className="card stack-10">
        <label htmlFor="iu" className="strong">Link zum Rezept</label>
        <input ref={input} id="iu" className="input" type="text" inputMode="url" autoCapitalize="off" autoCorrect="off" autoComplete="off" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)}
          onPaste={(e) => {
            const link = e.clipboardData.getData('text').match(/https?:\/\/\S+/)?.[0]
            if (link) {
              e.preventDefault()
              setUrl(link)
              importLink(link)
            }
          }}
        />
        {canPaste && (
          <button type="button" className="btn btn-soft" onClick={paste} disabled={busy}>Link einfügen und holen</button>
        )}
        <p className="muted tiny">
          Ich lese Name, Zutaten, Portionen und Zubereitung aus. Danach kannst du alles prüfen und anpassen, bevor es gespeichert wird.
          {household.no_wheat ? ' Weizenmehl wird wie immer erst auf der Einkaufsliste durch Dinkel ersetzt.' : ''}
        </p>
      </section>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={busy || !url.trim()}>{busy ? 'Lese Rezept …' : 'Rezept holen'}</button>
    </form>
  )
}
