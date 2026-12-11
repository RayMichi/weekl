import { useState } from 'react'
import { ACCENTS, type AccentId } from '../theme'
import { niceError, supabase, type Household, type Member } from '../supabase'
import { PlusIcon } from '../components/Icons'

type Props = {
  accent: AccentId
  onAccent: (id: AccentId) => void
  household: Household
  members: Member[]
  me: Member
}

export function Einstellungen({ accent, onAccent, household, members, me }: Props) {
  const current = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0]
  const [invite, setInvite] = useState<string | null>(null)
  const [error, setError] = useState('')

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
        <div className="members">
          {members.map((m) => (
            <div key={m.user_id} className="member">
              <span className="avatar" style={{ background: m.color }}>{m.display_name.slice(0, 1).toUpperCase()}</span>
              <span className="small strong">{m.user_id === me.user_id ? `${m.display_name} (du)` : m.display_name}</span>
            </div>
          ))}
          <div className="member">
            <button type="button" className="avatar avatar-add" aria-label="Person einladen" onClick={createInvite}>
              <PlusIcon size={18} />
            </button>
            <span className="small strong muted">Einladen</span>
          </div>
        </div>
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
      </section>

      <section className="card settings" aria-labelledby="later">
        <h2 id="later" className="section-label">KOMMT NOCH</h2>
        <div className="settings-row"><span>Ernährung und Qualität</span><span className="muted small">Phase 3–4</span></div>
        <div className="settings-row"><span>KI-Hilfe</span><span className="muted small">Phase 6</span></div>
        <div className="settings-row"><span>Kalender und Erinnerungen</span><span className="muted small">Phase 7</span></div>
      </section>

      <button type="button" className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>Abmelden</button>
      <p className="muted small center">Weekl · Version 0.2</p>
    </>
  )
}
