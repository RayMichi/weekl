import { useState, type FormEvent } from 'react'
import { niceError, supabase } from '../supabase'

export function Login() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setInfo('')
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) setError(niceError(error))
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: window.location.origin },
      })
      if (error) setError(niceError(error))
      else if (!data.session) {
        setInfo('Fast geschafft: Bestätige deine E-Mail über den Link in der Mail. Danach meldest du dich hier an.')
        setMode('signin')
      }
    }
    setBusy(false)
  }

  return (
    <div className="auth">
      <div className="auth-logo" aria-hidden="true">
        <img src="/pwa-192.png" alt="" width={72} height={72} />
      </div>
      <h1 className="title-l">Willkommen bei Weekl</h1>
      <p className="muted small">Euer Wochenplan, Abendessen und Einkaufsliste, auf allen Geräten gleich.</p>

      <div className="segmented" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'signin'} className={mode === 'signin' ? 'on' : ''} onClick={() => setMode('signin')}>Anmelden</button>
        <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'on' : ''} onClick={() => setMode('signup')}>Konto erstellen</button>
      </div>

      <form className="card stack-10" onSubmit={submit}>
        <label htmlFor="email" className="strong">E-Mail-Adresse</label>
        <input id="email" className="input" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@beispiel.de" />
        <label htmlFor="password" className="strong">Passwort</label>
        <input
          id="password"
          className="input"
          type="password"
          required
          minLength={8}
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {mode === 'signup' && <p className="muted small">Mindestens 8 Zeichen. Dein iPhone kann es sich im Schlüsselbund merken.</p>}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Moment …' : mode === 'signin' ? 'Anmelden' : 'Konto erstellen'}
        </button>
      </form>
      {info && <p className="invite small" role="status">{info}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  )
}
