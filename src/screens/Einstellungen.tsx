import { useState, type FormEvent } from 'react'
import { ACCENTS, type AccentId } from '../theme'
import { niceError, supabase, type Household, type Member } from '../supabase'
import { PlusIcon, TrashIcon } from '../components/Icons'
import { searchPlaces, type Place } from '../weather'
import { PERSON_COLORS } from '../events'
import type { EventsData } from '../useEvents'

type Theme = Member['theme']
type DietKey = 'vegetarian' | 'prefer_bio' | 'no_wheat' | 'low_sugar'

const DIET: { key: DietKey; label: string; hint: string }[] = [
  { key: 'vegetarian', label: 'Vegetarisch', hint: 'Nur vegetarische und vegane Rezepte vorschlagen' },
  { key: 'prefer_bio', label: 'Bio bevorzugen', hint: 'Zutaten standardmäßig als Bio markieren' },
  { key: 'no_wheat', label: 'Kein Weizenmehl', hint: 'Weizen wird auf der Einkaufsliste durch Dinkel ersetzt' },
  { key: 'low_sugar', label: 'Wenig Zucker', hint: 'Ungesüßte Varianten auf der Einkaufsliste' },
]

function WeatherPlace({ household, onHousehold }: { household: Household; onHousehold: (patch: Partial<Household>) => void }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Place[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function search(e: FormEvent) {
    e.preventDefault()
    if (q.trim().length < 2) return
    setBusy(true)
    setErr('')
    try {
      const r = await searchPlaces(q.trim())
      setResults(r)
      if (r.length === 0) setErr('Keinen Ort gefunden. Versuch es mit einer Stadt oder PLZ.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  function pick(p: Place) {
    onHousehold({ weather_place: p.name, weather_lat: p.lat, weather_lon: p.lon })
    setResults(null)
    setQ('')
  }

  return (
    <section className="card settings" aria-labelledby="weather">
      <h2 id="weather" className="section-label">WETTER · FÜR DEN HEUTE-TAB</h2>
      <div className="settings-row">
        <span className="stack-2">
          <span className="strong">Ort</span>
          <span className="muted tiny">{household.weather_place ?? 'Noch kein Ort gewählt'}</span>
        </span>
        {household.weather_place && (
          <button type="button" className="link small" onClick={() => onHousehold({ weather_place: null, weather_lat: null, weather_lon: null })}>
            Entfernen
          </button>
        )}
      </div>
      <form className="add-row" onSubmit={search} style={{ marginTop: 8 }}>
        <input className="input sm" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Stadt oder PLZ" aria-label="Ort suchen" enterKeyHint="search" />
        <button type="submit" className="btn btn-primary" disabled={busy || q.trim().length < 2} style={{ height: 44 }}>
          {busy ? '…' : 'Suchen'}
        </button>
      </form>
      {err && <p className="error small" style={{ marginTop: 8 }}>{err}</p>}
      {results && results.length > 0 && (
        <div className="place-list">
          {results.map((p) => (
            <button key={`${p.lat},${p.lon}`} type="button" className="place-item" onClick={() => pick(p)}>
              {p.name}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch${on ? ' on' : ''}`} onClick={onChange}>
      <span />
    </button>
  )
}

type Props = {
  theme: Theme
  onTheme: (t: Theme) => void
  onHousehold: (patch: Partial<Household>) => void
  accent: AccentId
  onAccent: (id: AccentId) => void
  household: Household
  members: Member[]
  me: Member
  ev: EventsData
  myId: string | undefined
}

export function Einstellungen({ theme, onTheme, onHousehold, accent, onAccent, household, members, me, ev, myId }: Props) {
  const current = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0]
  const [invite, setInvite] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [newName, setNewName] = useState('')

  async function addPerson(e: FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    setError('')
    try {
      await ev.addPerson(newName)
      setNewName('')
    } catch (err) {
      setError(niceError(err))
    }
  }
  function nextColor(color: string) {
    return PERSON_COLORS[(PERSON_COLORS.indexOf(color) + 1) % PERSON_COLORS.length]
  }
  async function removePerson(id: string, name: string) {
    if (!window.confirm(`${name} entfernen? Die Person wird auch aus allen Terminen ausgetragen.`)) return
    try {
      await ev.removePerson(id)
    } catch (err) {
      setError(niceError(err))
    }
  }

  async function createInvite() {
    setError('')
    const { data, error } = await supabase.rpc('create_invite')
    if (error) return setError(niceError(error))
    const code = data as string
    setInvite(code)
    const text = `Tritt unserer Familie „${household.name}“ in Weekl bei: ${window.location.origin} – Code: ${code}`
    if (navigator.share) navigator.share({ title: 'Weekl-Einladung', text }).catch(() => {})
  }

  return (
    <>
      <header className="screen-header">
        <h1 className="title-l">Einstellungen</h1>
      </header>

      <section className="card settings" aria-labelledby="family">
        <h2 id="family" className="section-label">FAMILIE · {household.name.toUpperCase()}</h2>
        {ev.people.length > 0 ? (
          <div className="people">
            {ev.people.map((p) => (
              <div key={p.id} className="settings-row">
                <button type="button" className="avatar" style={{ background: p.color }} aria-label={`Farbe von ${p.name} ändern`} onClick={() => ev.updatePerson(p.id, { color: nextColor(p.color) })}>
                  {p.name.slice(0, 1).toUpperCase()}
                </button>
                <span className="stack-2" style={{ flex: 1 }}>
                  <span className="strong">{p.id === myId ? `${p.name} (du)` : p.name}</span>
                  <span className="muted tiny">{p.user_id ? 'nutzt die App' : 'ohne eigenen Zugang'}</span>
                </span>
                {!p.user_id && (
                  <button type="button" className="icon-btn" aria-label={`${p.name} entfernen`} onClick={() => removePerson(p.id, p.name)}>
                    <TrashIcon />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="members">
            {members.map((m) => (
              <div key={m.user_id} className="member">
                <span className="avatar" style={{ background: m.color }}>{m.display_name.slice(0, 1).toUpperCase()}</span>
                <span className="small strong">{m.user_id === me.user_id ? `${m.display_name} (du)` : m.display_name}</span>
              </div>
            ))}
          </div>
        )}
        <form className="add-row" onSubmit={addPerson} style={{ marginTop: 8 }}>
          <input className="input sm" value={newName} maxLength={40} onChange={(e) => setNewName(e.target.value)} placeholder="Person hinzufügen, z. B. Kind" aria-label="Name der Person" />
          <button type="submit" className="btn btn-primary" disabled={!newName.trim()} style={{ height: 44 }}>Hinzufügen</button>
        </form>
        <p className="muted tiny" style={{ marginTop: 6 }}>Tipp auf einen Kreis, um die Farbe zu ändern. Für einen zweiten App-Zugang:</p>
        <button type="button" className="btn btn-soft" onClick={createInvite} style={{ marginTop: 6 }}>
          <PlusIcon size={18} /> Erwachsenen einladen
        </button>
        {invite && (
          <p className="invite small">
            Einladungscode: <strong className="code">{invite}</strong>
            <br />
            <span className="muted">7 Tage gültig, einmal nutzbar.</span>
          </p>
        )}
        {error && <p className="error small" role="alert">{error}</p>}
      </section>

      <section className="card settings" aria-labelledby="look">
        <h2 id="look" className="section-label">AUSSEHEN</h2>
        <div className="settings-row">
          <span className="strong">Akzentfarbe</span>
          <div className="swatches" role="radiogroup" aria-label="Akzentfarbe">
            {ACCENTS.map((a) => (
              <button
                type="button"
                key={a.id}
                role="radio"
                aria-checked={a.id === accent}
                aria-label={a.name}
                className={`swatch${a.id === accent ? ' on' : ''}`}
                style={{ background: a.hex, ['--ring' as string]: a.hex }}
                onClick={() => onAccent(a.id)}
              />
            ))}
          </div>
        </div>
        <p className="muted small">{current.name} · auf all deinen Geräten</p>
        <div className="settings-row">
          <span className="strong">Design</span>
        </div>
        <div className="segmented" role="radiogroup" aria-label="Design">
          {(['system', 'light', 'dark'] as Theme[]).map((t) => (
            <button type="button" key={t} role="radio" aria-checked={theme === t} className={theme === t ? 'on' : ''} onClick={() => onTheme(t)}>
              {t === 'system' ? 'Automatisch' : t === 'light' ? 'Hell' : 'Dunkel'}
            </button>
          ))}
        </div>
        <p className="muted small" style={{ marginTop: 8 }}>Automatisch folgt der Einstellung deines Geräts.</p>
      </section>

      <WeatherPlace household={household} onHousehold={onHousehold} />

      <section className="card settings" aria-labelledby="diet">
        <h2 id="diet" className="section-label">ERNÄHRUNG · FÜR DIE GANZE FAMILIE</h2>
        {DIET.map((d) => (
          <div key={d.key} className="settings-row">
            <span className="stack-2">
              <span className="strong">{d.label}</span>
              <span className="muted tiny">{d.hint}</span>
            </span>
            <Switch on={household[d.key]} label={d.label} onChange={() => onHousehold({ [d.key]: !household[d.key] })} />
          </div>
        ))}
        <div className="settings-row">
          <span className="stack-2">
            <span className="strong">Einkaufsliste für</span>
            <span className="muted tiny">So viele Tage ab heute werden eingeplant</span>
          </span>
          <span className="stepper">
            <button type="button" aria-label="Weniger Tage" onClick={() => onHousehold({ shopping_days: Math.max(1, household.shopping_days - 1) })}>−</button>
            <span className="strong">{household.shopping_days} T.</span>
            <button type="button" aria-label="Mehr Tage" onClick={() => onHousehold({ shopping_days: Math.min(14, household.shopping_days + 1) })}>+</button>
          </span>
        </div>
        <div className="settings-row">
          <span className="strong">Standard-Portionen</span>
          <span className="stepper">
            <button type="button" aria-label="Weniger Portionen" onClick={() => onHousehold({ default_servings: Math.max(1, household.default_servings - 1) })}>−</button>
            <span className="strong">{household.default_servings}</span>
            <button type="button" aria-label="Mehr Portionen" onClick={() => onHousehold({ default_servings: Math.min(12, household.default_servings + 1) })}>+</button>
          </span>
        </div>
      </section>

      <section className="card settings" aria-labelledby="later">
        <h2 id="later" className="section-label">KOMMT NOCH</h2>
        <div className="settings-row"><span>Rezept-Import per Link</span><span className="muted small">Phase 5</span></div>
        <div className="settings-row"><span>KI-Hilfe</span><span className="muted small">Phase 6</span></div>
        <div className="settings-row"><span>Neues App-Icon und Erinnerungen</span><span className="muted small">Feinschliff</span></div>
      </section>

      <button type="button" className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>Abmelden</button>
      <p className="muted small center">Weekl · Version 0.7</p>
    </>
  )
}
