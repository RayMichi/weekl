import { useState, type FormEvent } from 'react'
import { niceError, supabase } from '../supabase'

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [family, setFamily] = useState('')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } =
      mode === 'create'
        ? await supabase.rpc('create_household', { p_name: family, p_display_name: name })
        : await supabase.rpc('join_household', { p_code: code, p_display_name: name })
    setBusy(false)
    if (error && /schon in einer Familie/.test(error.message)) onDone()
    else if (error) setError(niceError(error))
    else onDone()
  }

  return (
    <div className="auth">
      <h1 className="title-l">Eure Familie</h1>
      <p className="muted small">Leg eure Familie an oder tritt mit dem Code bei, den dir jemand geschickt hat.</p>

      <div className="segmented" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'create'} className={mode === 'create' ? 'on' : ''} onClick={() => setMode('create')}>Neu anlegen</button>
        <button type="button" role="tab" aria-selected={mode === 'join'} className={mode === 'join' ? 'on' : ''} onClick={() => setMode('join')}>Mit Code beitreten</button>
      </div>

      <form className="card stack-10" onSubmit={submit}>
        {mode === 'create' ? (
          <>
            <label htmlFor="family" className="strong">Name der Familie</label>
            <input id="family" className="input" required maxLength={60} value={family} onChange={(e) => setFamily(e.target.value)} placeholder="z. B. Familie Meyer" />
          </>
        ) : (
          <>
            <label htmlFor="code" className="strong">Einladungscode</label>
            <input id="code" className="input code-input" required maxLength={6} autoCapitalize="characters" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" />
          </>
        )}
        <label htmlFor="name" className="strong">Dein Name</label>
        <input id="name" className="input" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Michi" />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Moment …' : mode === 'create' ? 'Familie anlegen' : 'Beitreten'}
        </button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>Abmelden</button>
    </div>
  )
}
